import { randomInt, randomUUID } from 'node:crypto';
import { calculateFeedback, isValidNumber } from '../src/game/feedback.js';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const cleanName = (name) => typeof name === 'string' && name.trim().length >= 1 && name.trim().length <= 16 ? name.trim() : null;

export function createRooms({ graceMs = 30000, getIceServers, maxRooms = 500 } = {}) {
  const rooms = new Map();
  const sessions = new Map();

  function view(room, seat) {
    const match = room.match;
    const result = match?.phase === 'result';
    return {
      code: room.code,
      seat,
      iceServers: getIceServers ? getIceServers() : [],
      players: room.players.map((player) => ({
        name: player.name,
        connected: player.connected,
        confirmed: Boolean(match?.secrets[player.seat]),
      })),
      ready: match?.secrets.map(Boolean) || [false, false],
      rematch: [room.rematch.has(0), room.rematch.has(1)],
      phase: match?.phase || 'lobby',
      turn: match?.turn ?? null,
      finalChanceFor: match?.finalChanceFor === null || match?.finalChanceFor === undefined
        ? null
        : match.finalChanceFor === seat ? 0 : 1,
      draw: Boolean(match?.draw),
      paused: room.players.some((player) => !player.connected),
      startedAt: match?.startedAt || null,
      finishedAt: match?.finishedAt || null,
      winner: match ? (match.winner === null ? null : match.winner === seat ? 0 : 1) : null,
      ownSecret: match?.secrets[seat] || null,
      opponentSecret: result ? match.secrets[1 - seat] : null,
      secretsForResult: result ? [match.secrets[seat], match.secrets[1 - seat]] : null,
      histories: match ? [match.histories[seat], match.histories[1 - seat].map((item) => ({ guess: item.guess, correctDigits: item.correctDigits, correctPositions: item.correctPositions }))] : [[], []],
      counts: match ? [match.histories[seat].length, match.histories[1 - seat].length] : [0, 0],
      duration: result && match.finishedAt ? match.finishedAt - match.startedAt : null,
      forfeited: match?.forfeited || null,
    };
  }

  function sync(room) {
    room.players.forEach((player) => {
      if (player.connected) player.send('state', view(room, player.seat));
    });
  }

  function close(room, reason, except) {
    rooms.delete(room.code);
    room.players.forEach((player) => {
      clearTimeout(player.grace);
      sessions.delete(player.token);
      if (player !== except) player.send('closed', reason);
    });
  }

  function find(token, sender) {
    if (typeof token !== 'string') return null;
    const room = sessions.get(token);
    if (!room) return null;
    const seat = room.players.findIndex((player) => player.token === token);
    if (seat < 0) return null;
    const player = room.players[seat];
    if (sender && (!player.connected || player.send !== sender)) return null;
    return { room, seat, player };
  }

  function leave(token, reasonOrSender = 'Your opponent left the room.', sender) {
    const reason = typeof reasonOrSender === 'string' ? reasonOrSender : 'Your opponent left the room.';
    const currentSender = typeof reasonOrSender === 'function' ? reasonOrSender : sender;
    const found = find(token, currentSender);
    if (!found) return;
    const { room, seat, player } = found;
    if (room.match?.phase === 'playing' || room.match?.phase === 'choosing') {
      room.match.phase = 'result';
      room.match.winner = 1 - seat;
      room.match.finishedAt = Date.now();
      room.match.forfeited = seat;
      sync(room);
    } else if (room.players.length === 2) {
      close(room, reason, player);
      return;
    }
    clearTimeout(player.grace);
    sessions.delete(token);
    close(room, reason, player);
  }

  function seatPlayer(room, name, send) {
    const seat = room.players.length;
    const player = { token: randomUUID(), name, send, connected: true, seat };
    room.players.push(player);
    sessions.set(player.token, room);
    sync(room);
    return { token: player.token, code: room.code };
  }

  return {
    size: () => rooms.size,
    create(name, send) {
      const clean = cleanName(name);
      if (!clean) return { error: 'Use a nickname of 1 to 16 characters.' };
      if (rooms.size >= maxRooms) return { error: 'Server is busy. Try again soon.' };
      let code;
      do code = Array.from({ length: 6 }, () => CHARS[randomInt(CHARS.length)]).join(''); while (rooms.has(code));
      const room = { code, players: [], match: null, rematch: new Set() };
      rooms.set(code, room);
      return seatPlayer(room, clean, send);
    },
    join(code, name, send) {
      const clean = cleanName(name);
      if (!clean) return { error: 'Use a nickname of 1 to 16 characters.' };
      if (typeof code !== 'string' || !/^[A-Za-z0-9]{6}$/.test(code)) return { error: 'Enter a valid room code.' };
      const room = rooms.get(code.toUpperCase());
      if (!room) return { error: 'No room with that code.' };
      if (room.players.length >= 2) return { error: 'That room is full.' };
      if (room.match) return { error: 'That match has already started.' };
      const result = seatPlayer(room, clean, send);
      room.match = {
        phase: 'choosing',
        turn: null,
        secrets: [null, null],
        histories: [[], []],
        startedAt: null,
        finishedAt: null,
        winner: null,
        firstPlayer: null,
        finalChanceFor: null,
        solvedBy: null,
        draw: false,
        forfeited: null,
      };
      sync(room);
      return result;
    },
    resume(token, send) {
      const found = find(token);
      if (!found) return { error: 'That room has ended.' };
      clearTimeout(found.player.grace);
      if (found.player.connected && found.player.send !== send) {
        found.player.send('replaced');
      }
      found.player.send = send;
      found.player.connected = true;
      sync(found.room);
      return { token, code: found.room.code };
    },
    drop(token, send) {
      const found = find(token);
      if (!found || found.player.send !== send) return;
      found.player.connected = false;
      found.player.send = () => {};
      sync(found.room);
      found.player.grace = setTimeout(() => leave(token, 'Your opponent did not reconnect.'), graceMs);
    },
    confirmSecret(token, secret, sender) {
      const found = find(token, sender);
      if (!found) return { error: 'Room membership is invalid.' };
      if (!isValidNumber(secret)) return { error: 'Enter exactly four digits from 1000 to 9999.' };
      const { room, seat } = found;
      if (!room.match) room.match = {
        phase: 'choosing',
        turn: null,
        secrets: [null, null],
        histories: [[], []],
        startedAt: null,
        finishedAt: null,
        winner: null,
        firstPlayer: null,
        finalChanceFor: null,
        solvedBy: null,
        draw: false,
        forfeited: null,
      };
      if (room.match.phase !== 'choosing') return { error: 'The secret cannot be changed now.' };
      if (room.match.secrets[seat]) return { error: 'Secret number already confirmed.' };
      room.match.secrets[seat] = String(secret);
      if (room.match.secrets.every(Boolean)) {
        room.match.phase = 'playing';
        room.match.firstPlayer = Math.random() < 0.5 ? 0 : 1;
        room.match.turn = room.match.firstPlayer;
        room.match.startedAt = Date.now();
      }
      sync(room);
      return {};
    },
    guess(token, guess, sender) {
      const found = find(token, sender);
      if (!found) return { error: 'Room membership is invalid.' };
      const { room, seat } = found;
      const match = room.match;
      if (!match || match.phase !== 'playing') return { error: 'The match is not accepting guesses.' };
      if (match.turn !== seat) return { error: 'It is not your turn.' };
      if (!isValidNumber(guess)) return { error: 'Enter exactly four digits from 1000 to 9999.' };
      const feedback = calculateFeedback(match.secrets[1 - seat], guess);
      match.histories[seat].push({ guess: String(guess), ...feedback });
      const solved = feedback.correctPositions === 4;
      if (match.finalChanceFor === seat) {
        match.phase = 'result';
        match.draw = solved;
        match.winner = solved ? null : match.solvedBy;
        match.finalChanceFor = null;
        match.finishedAt = Date.now();
        sync(room);
        return {};
      }
      if (solved && seat === match.firstPlayer) {
        match.solvedBy = seat;
        match.finalChanceFor = 1 - seat;
        match.turn = 1 - seat;
        sync(room);
        return {};
      }
      if (solved) {
        match.winner = seat;
        match.draw = false;
        match.phase = 'result';
        match.finishedAt = Date.now();
        sync(room);
        return {};
      }
      match.turn = 1 - seat;
      sync(room);
      return {};
    },
    rematch(token, sender) {
      const found = find(token, sender);
      if (!found) return { error: 'Room membership is invalid.' };
      const { room, seat } = found;
      if (room.match?.phase !== 'result') return { error: 'The match is not over.' };
      room.rematch.add(seat);
      if (room.rematch.size === 2) {
        room.rematch.clear();
        room.match = {
          phase: 'choosing',
          turn: null,
          secrets: [null, null],
          histories: [[], []],
          startedAt: null,
          finishedAt: null,
          winner: null,
          firstPlayer: null,
          finalChanceFor: null,
          solvedBy: null,
          draw: false,
          forfeited: null,
        };
      }
      sync(room);
      return {};
    },
    signal(token, data, sender) {
      const found = find(token, sender);
      if (!found) return { error: 'Invalid voice signal.' };
      if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: 'Invalid voice signal.' };
      if (JSON.stringify(data).length > 24000) return { error: 'Invalid voice signal.' };
      found.room.players[1 - found.seat]?.send('signal', data);
      return {};
    },
    leave,
    closeAll(reason = 'The server restarted. Please create a new room.') {
      for (const room of rooms.values()) close(room, reason);
      sessions.clear();
    },
  };
}
