import { useEffect, useRef, useState } from 'react';
import useRoom from './hooks/useRoom.js';
import useVoice from './hooks/useVoice.js';
import { createCpu } from './game/cpu.js';
import { submitGuess } from './game/engine.js';
import HomeScreen from './components/HomeScreen.jsx';
import { HowToPlayModal, LeaveRoomModal, SettingsModal } from './components/Modals.jsx';
import { ConnectingScreen, FriendEntry, WaitingRoom } from './components/LobbyScreens.jsx';
import SecretSelector from './components/SecretSelector.jsx';
import GameBoard from './components/GameBoard.jsx';
import ResultScreen from './components/ResultScreen.jsx';

const randomSecret = () => String(1000 + Math.floor(Math.random() * 9000));
const DEDUCTIONS_KEY_PREFIX = 'mind-battle-deductions:';
const EMPTY_DEDUCTIONS = ['', '', '', ''];

function readInitialInvite() {
  const url = new URL(window.location.href);
  const requested = url.searchParams.has('room');
  const code = (url.searchParams.get('room') || '').trim().toUpperCase();
  return {
    requested,
    code,
    error: requested && !/^[A-Z0-9]{6}$/.test(code)
      ? 'This invitation link has an invalid room code.'
      : '',
  };
}

function readInitialReduceMotion() {
  try {
    const saved = localStorage.getItem('mind-battle-reduce-motion');
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return false;
}

function readDeductions(token) {
  if (!token) return EMPTY_DEDUCTIONS;
  try {
    const saved = JSON.parse(localStorage.getItem(`${DEDUCTIONS_KEY_PREFIX}${token}`) || 'null');
    return Array.isArray(saved) && saved.length === 4 && saved.every((value) => typeof value === 'string' && /^\d?$/.test(value))
      ? saved
      : EMPTY_DEDUCTIONS;
  } catch {
    return EMPTY_DEDUCTIONS;
  }
}

function clearDeductions(token) {
  if (!token) return;
  try {
    localStorage.removeItem(`${DEDUCTIONS_KEY_PREFIX}${token}`);
  } catch {
    // Private notes are best-effort client-side data.
  }
}

function hasSavedSession() {
  try {
    return Boolean(localStorage.getItem('mind-battle-token'));
  } catch {
    return false;
  }
}

function clearRoomUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('room')) return;
  url.searchParams.delete('room');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

export default function App() {
  const room = useRoom();
  const [initialInvite] = useState(readInitialInvite);
  const [screen, setScreen] = useState(() =>
    initialInvite.requested ? 'friend' : hasSavedSession() ? 'lobby' : 'home',
  );
  const [how, setHow] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaveConfirmationOpen, setLeaveConfirmationOpen] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(readInitialReduceMotion);
  const [lobbyName, setLobbyName] = useState('');
  const [joinCode, setJoinCode] = useState(initialInvite.code);
  const [inviteError, setInviteError] = useState(initialInvite.error);
  const [cpuState, setCpuState] = useState(null);
  const [cpuThinking, setCpuThinking] = useState(false);
  const [deductions, setDeductions] = useState(() => readDeductions(room.sessionToken));
  const cpuRef = useRef(null);
  const previousSessionToken = useRef(room.sessionToken);

  useEffect(() => {
    try {
      localStorage.setItem('mind-battle-reduce-motion', String(reduceMotion));
    } catch {
      // ignore storage errors
    }
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    if (room.state) setScreen('lobby');
  }, [room.state]);

  useEffect(() => {
    if (room.state?.phase === 'choosing') {
      clearDeductions(room.sessionToken);
      setDeductions(EMPTY_DEDUCTIONS);
    }
  }, [room.state?.phase, room.sessionToken]);

  useEffect(() => {
    const previousToken = previousSessionToken.current;
    if (previousToken !== room.sessionToken) {
      clearDeductions(previousToken);
      setDeductions(readDeductions(room.sessionToken));
      previousSessionToken.current = room.sessionToken;
    }
  }, [room.sessionToken]);

  useEffect(() => {
    if (!room.sessionToken || room.state?.phase !== 'playing') return;
    try {
      localStorage.setItem(`${DEDUCTIONS_KEY_PREFIX}${room.sessionToken}`, JSON.stringify(deductions));
    } catch {
      // Private notes are best-effort client-side data.
    }
  }, [deductions, room.sessionToken, room.state?.phase]);

  useEffect(() => {
    if (room.closedReason) {
      clearRoomUrl();
      setLeaveConfirmationOpen(false);
      setScreen('home');
    }
  }, [room.closedReason]);

  function startCpu(secret) {
    const cpuSecret = randomSecret();
    cpuRef.current = createCpu(cpuSecret);
    setDeductions(['', '', '', '']);
    setCpuState({
      phase: 'playing',
      turn: Math.random() < 0.5 ? 0 : 1,
      secrets: [secret, cpuSecret],
      histories: [[], []],
      startedAt: Date.now(),
      finishedAt: null,
      winner: null,
    });
  }

  useEffect(() => {
    if (!cpuState || cpuState.phase !== 'playing' || cpuState.turn !== 1) return;
    setCpuThinking(true);
    const timer = setTimeout(() => {
      const guess = cpuRef.current.chooseGuess();
      const result = submitGuess(cpuState, 1, guess);
      if (result.error) return setCpuThinking(false);
      cpuRef.current.receiveFeedback(result.feedback);
      setCpuState({
        ...result.state,
        secrets: cpuState.secrets,
      });
      setCpuThinking(false);
    }, 900);
    return () => clearTimeout(timer);
  }, [cpuState]);

  function cpuSubmit(guess) {
    const result = submitGuess(cpuState, 0, guess);
    if (!result.error) setCpuState(result.state);
  }

  function leaveAll() {
    if (room.state?.players?.length > 1) {
      setLeaveConfirmationOpen(true);
      return;
    }
    confirmLeave();
  }

  function confirmLeave() {
    setLeaveConfirmationOpen(false);
    clearDeductions(room.sessionToken);
    if (screen === 'lobby' || room.state) {
      room.leave();
      clearRoomUrl();
    }
    setCpuState(null);
    setDeductions(['', '', '', '']);
    setScreen('home');
  }

  const isCpu = screen === 'cpu-game';
  const state = isCpu ? cpuState : room.state;
  const voice = useVoice(room.socket, {
    peer: !isCpu && room.sessionReady && state?.phase === 'playing' && state.players?.length === 2,
    host: !isCpu && state?.seat === 0,
    iceServers: state?.iceServers || [],
  });

  const overlays = (
    <>
      {how && <HowToPlayModal onClose={() => setHow(false)} />}
      {settingsOpen && (
        <SettingsModal
          reduceMotion={reduceMotion}
          onToggleReduceMotion={() => setReduceMotion((value) => !value)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </>
  );

  if (screen === 'home') {
    return (
      <>
        {overlays}
        <HomeScreen
          notice={room.closedReason}
          onPlayCpu={() => setScreen('cpu-name')}
          onPlayFriend={() => setScreen('friend')}
          onOpenHow={() => setHow(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </>
    );
  }

  if (screen === 'cpu-name') {
    return (
      <SecretSelector
        title="Choose your secret"
        onBack={() => setScreen('home')}
        onConfirm={(secret) => {
          startCpu(secret);
          setScreen('cpu-game');
        }}
      />
    );
  }

  if (screen === 'friend') {
    return (
      <FriendEntry
        lobbyName={lobbyName}
        joinCode={joinCode}
        error={inviteError || room.error}
        onChangeName={setLobbyName}
        onChangeCode={(val) => {
          setJoinCode(val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
          setInviteError('');
        }}
        disabled={room.resuming}
        onCreate={() => room.request('create', { name: lobbyName.trim() })}
        onJoin={() => room.request('join', { name: lobbyName.trim(), code: joinCode })}
        onBack={() => {
          clearRoomUrl();
          setScreen('home');
        }}
      />
    );
  }

  if ((screen === 'lobby' && !room.state) || room.state?.phase === 'lobby' || room.state?.phase === 'choosing') {
    const lobbyState = room.state;
    if (!lobbyState) return (
      <ConnectingScreen
        onBack={leaveAll}
        title={room.resuming ? 'Restoring your session…' : room.error ? 'Unable to confirm session' : 'Joining room…'}
        message={room.resuming
          ? 'Validating your saved session with the match server.'
          : room.error || 'Establishing a connection to the match server.'}
      />
    );
    if (lobbyState.phase === 'choosing') {
      return lobbyState.ownSecret ? (
        <>
          <SecretSelector waiting onBack={leaveAll} />
          {leaveConfirmationOpen && <LeaveRoomModal onCancel={() => setLeaveConfirmationOpen(false)} onConfirm={confirmLeave} />}
        </>
      ) : (
        <>
          <SecretSelector
            title="Choose your secret"
            onBack={leaveAll}
            onConfirm={(secret) => room.request('confirmSecret', { secret })}
          />
          {leaveConfirmationOpen && <LeaveRoomModal onCancel={() => setLeaveConfirmationOpen(false)} onConfirm={confirmLeave} />}
        </>
      );
    }
    return (
      <>
        <WaitingRoom
          code={lobbyState.code}
          players={lobbyState.players}
          onLeave={leaveAll}
        />
        {leaveConfirmationOpen && <LeaveRoomModal onCancel={() => setLeaveConfirmationOpen(false)} onConfirm={confirmLeave} />}
      </>
    );
  }

  if (!state) return null;

  if (state.phase === 'result') {
    const winnerName = state.draw
      ? 'Both players'
      : isCpu
        ? (state.winner === 0 ? 'You' : 'Mind')
        : (state.players?.[state.winner === 0 ? state.seat : 1 - state.seat]?.name || 'Opponent');
    const ownWon = state.winner === 0;
    const duration = isCpu ? state.finishedAt - state.startedAt : state.duration;
    const ownSecret = isCpu ? state.secrets[0] : state.secretsForResult?.[0];
    const opponentSecret = isCpu ? state.secrets[1] : state.secretsForResult?.[1];
    const rematchPending = !isCpu && Boolean(room.state?.rematch?.[room.state?.seat ?? 0]);

    return (
      <>
        <ResultScreen
          isCpu={isCpu}
          draw={Boolean(state.draw)}
          ownWon={ownWon}
          winnerName={winnerName}
          ownSecret={ownSecret}
          opponentSecret={opponentSecret}
          yourGuesses={state.histories?.[0]?.length || 0}
          theirGuesses={state.histories?.[1]?.length || 0}
          duration={duration}
          rematchPending={rematchPending}
          onRematch={() => (isCpu ? setScreen('cpu-name') : room.request('rematch'))}
          onHome={leaveAll}
        />
        {leaveConfirmationOpen && <LeaveRoomModal onCancel={() => setLeaveConfirmationOpen(false)} onConfirm={confirmLeave} />}
      </>
    );
  }

  const myTurn = isCpu ? state.turn === 0 : state.turn === state.seat;
  const names = isCpu
    ? ['You', 'Mind']
    : [state.players?.[state.seat]?.name || 'Player', state.players?.[1 - state.seat]?.name || 'Opponent'];
  const ownSecret = isCpu ? state.secrets[0] : state.ownSecret;
  const histories = isCpu ? state.histories : [state.histories?.[0] || [], state.histories?.[1] || []];

  return (
    <>
      {overlays}
      {leaveConfirmationOpen && <LeaveRoomModal onCancel={() => setLeaveConfirmationOpen(false)} onConfirm={confirmLeave} />}
      <GameBoard
        isCpu={isCpu}
        online={room.online && room.sessionReady}
        names={names}
        myTurn={myTurn && (isCpu || room.sessionReady)}
        cpuThinking={cpuThinking}
        ownSecret={ownSecret}
        deductions={deductions}
        histories={histories}
        finalChanceFor={state.finalChanceFor}
        voice={voice}
        onChangeDeduction={(index, value) =>
          setDeductions((current) =>
            current.map((digit, position) => (position === index ? value : digit)),
          )
        }
        onClearDeductions={() => setDeductions(['', '', '', ''])}
        onSubmitGuess={isCpu ? cpuSubmit : (guess) => room.sessionReady && room.request('guess', { guess })}
        onOpenHow={() => setHow(true)}
        onLeave={leaveAll}
      />
    </>
  );
}
