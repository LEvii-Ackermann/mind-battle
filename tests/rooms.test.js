import test from 'node:test';
import assert from 'node:assert/strict';
import { createRooms } from '../server/rooms.js';

function sink() {
  const events = [];
  return { events, send: (event, data) => events.push({ event, data }) };
}

test('room membership, privacy, turns and winning', () => {
  const rooms = createRooms({ graceMs: 30000 });
  const host = sink();
  const guest = sink();
  const created = rooms.create('Host', host.send);
  const joined = rooms.join(created.code, 'Guest', guest.send);
  assert.equal(joined.token.length, 36);

  rooms.confirmSecret(created.token, '1234', host.send);
  rooms.confirmSecret(joined.token, '5678', guest.send);
  const hostState = host.events.at(-1).data;
  const guestState = guest.events.at(-1).data;
  assert.equal(hostState.ownSecret, '1234');
  assert.equal(hostState.opponentSecret, null);
  assert.equal(guestState.ownSecret, '5678');
  assert.equal(guestState.opponentSecret, null);

  const activeTurn = hostState.turn;
  const first = activeTurn === 0 ? created : joined;
  const firstSink = activeTurn === 0 ? host : guest;
  rooms.guess(first.token, activeTurn === 0 ? '5678' : '1234', firstSink.send);
  assert.equal(firstSink.events.at(-1).data.phase, 'playing');
  assert.equal(firstSink.events.at(-1).data.finalChanceFor, 1);
  const second = activeTurn === 0 ? joined : created;
  const secondSink = activeTurn === 0 ? guest : host;
  rooms.guess(second.token, activeTurn === 0 ? '1234' : '5678', secondSink.send);
  const result = firstSink.events.at(-1).data;
  assert.equal(result.phase, 'result');
  assert.equal(result.draw, true);
  assert.equal(result.secretsForResult.length, 2);
});

test('both secret confirmations transition and broadcast the active match', () => {
  const rooms = createRooms();
  const host = sink();
  const guest = sink();
  const created = rooms.create('Host', host.send);
  const joined = rooms.join(created.code, 'Guest', guest.send);

  assert.deepEqual(rooms.confirmSecret(created.token, '1234', host.send), {});
  assert.equal(host.events.at(-1).data.phase, 'choosing');
  assert.equal(guest.events.at(-1).data.phase, 'choosing');

  assert.deepEqual(rooms.confirmSecret(joined.token, '5678', guest.send), {});
  const hostState = host.events.at(-1).data;
  const guestState = guest.events.at(-1).data;
  assert.equal(hostState.phase, 'playing');
  assert.equal(guestState.phase, 'playing');
  assert.ok([0, 1].includes(hostState.turn));
  assert.equal(hostState.turn, guestState.turn);
  assert.equal(hostState.ownSecret, '1234');
  assert.equal(hostState.opponentSecret, null);
  assert.equal(guestState.ownSecret, '5678');
  assert.equal(guestState.opponentSecret, null);
});

test('online final chance survives reconnection and finishes only after its guess', () => {
  const rooms = createRooms();
  const host = sink();
  const guest = sink();
  const created = rooms.create('Host', host.send);
  const joined = rooms.join(created.code, 'Guest', guest.send);
  rooms.confirmSecret(created.token, '1234', host.send);
  rooms.confirmSecret(joined.token, '5678', guest.send);

  const firstSeat = host.events.at(-1).data.turn;
  const first = firstSeat === 0 ? created : joined;
  const firstSink = firstSeat === 0 ? host : guest;
  const second = firstSeat === 0 ? joined : created;
  const secondSink = firstSeat === 0 ? guest : host;
  rooms.guess(first.token, firstSeat === 0 ? '5678' : '1234', firstSink.send);

  const firstState = firstSink.events.at(-1).data;
  const secondState = secondSink.events.at(-1).data;
  assert.equal(firstState.phase, 'playing');
  assert.equal(firstState.finalChanceFor, 1);
  assert.equal(secondState.finalChanceFor, 0);
  assert.equal(firstState.secretsForResult, null);
  assert.equal(rooms.guess(first.token, '9999', firstSink.send).error.includes('turn'), true);

  rooms.drop(second.token, secondSink.send);
  const reconnected = sink();
  rooms.resume(second.token, reconnected.send);
  assert.equal(reconnected.events.at(-1).data.phase, 'playing');
  assert.equal(reconnected.events.at(-1).data.finalChanceFor, 0);

  rooms.guess(second.token, '9999', reconnected.send);
  const finished = firstSink.events.at(-1).data;
  assert.equal(finished.phase, 'result');
  assert.equal(finished.winner, 0);
  assert.equal(finished.draw, false);
  assert.equal(finished.histories[0].length, 1);
  assert.equal(finished.histories[1].length, 1);
  assert.equal(finished.secretsForResult.length, 2);
  assert.ok(rooms.guess(second.token, '1234', reconnected.send).error);

  rooms.rematch(created.token, firstSeat === 0 ? host.send : reconnected.send);
  rooms.rematch(joined.token, firstSeat === 0 ? reconnected.send : guest.send);
  assert.equal(firstSink.events.at(-1).data.phase, 'choosing');
  assert.equal(firstSink.events.at(-1).data.finalChanceFor, null);
  assert.equal(firstSink.events.at(-1).data.draw, false);
  rooms.closeAll();
});

test('invalid secret and unauthorized guess are rejected', () => {
  const rooms = createRooms();
  const host = sink();
  const created = rooms.create('Host', host.send);
  assert.equal(rooms.confirmSecret(created.token, '0123', host.send).error.includes('digits'), true);
  assert.equal(rooms.guess(created.token, '1234', host.send).error.includes('not'), true);
});
