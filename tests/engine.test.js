import test from 'node:test';
import assert from 'node:assert/strict';
import { createCpuMatch, submitGuess } from '../src/game/engine.js';

function activeMatch() {
  return {
    ...createCpuMatch('1234'),
    turn: 0,
    firstPlayer: 0,
    secrets: ['1234', '5678'],
  };
}

test('first player solves and second player misses the final chance', () => {
  const firstGuess = submitGuess(activeMatch(), 0, '5678');
  assert.equal(firstGuess.state.phase, 'playing');
  assert.equal(firstGuess.state.finalChanceFor, 1);
  assert.equal(firstGuess.state.solvedBy, 0);
  assert.equal(firstGuess.state.turn, 1);
  assert.equal(firstGuess.state.histories[0].length, 1);

  assert.match(submitGuess(firstGuess.state, 0, '5678').error, /turn/i);
  const finalGuess = submitGuess(firstGuess.state, 1, '9999');
  assert.equal(finalGuess.state.phase, 'result');
  assert.equal(finalGuess.state.winner, 0);
  assert.equal(finalGuess.state.draw, false);
  assert.equal(finalGuess.state.histories[1].length, 1);
  assert.ok(finalGuess.state.finishedAt >= finalGuess.state.startedAt);
  assert.match(submitGuess(finalGuess.state, 1, '1234').error, /not accepting/i);
});

test('both players solving in equal attempts produces a draw', () => {
  const firstGuess = submitGuess(activeMatch(), 0, '5678');
  const finalGuess = submitGuess(firstGuess.state, 1, '1234');
  assert.equal(finalGuess.state.phase, 'result');
  assert.equal(finalGuess.state.draw, true);
  assert.equal(finalGuess.state.winner, null);
  assert.equal(finalGuess.state.histories[0].length, finalGuess.state.histories[1].length);
});

test('second player wins immediately by solving during normal gameplay', () => {
  const firstTurn = submitGuess(activeMatch(), 0, '9999');
  const secondTurn = submitGuess(firstTurn.state, 1, '1234');
  assert.equal(secondTurn.state.phase, 'result');
  assert.equal(secondTurn.state.winner, 1);
  assert.equal(secondTurn.state.draw, false);
  assert.equal(secondTurn.state.finalChanceFor, null);
});

test('out-of-turn and invalid guesses are rejected', () => {
  const state = { ...createCpuMatch('1234'), turn: 1, secrets: ['1234', '5678'] };
  assert.equal(submitGuess(state, 0, '1234').error.includes('turn'), true);
  assert.ok(submitGuess({ ...state, turn: 0 }, 0, '0123').error);
});
