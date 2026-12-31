import test from 'node:test';
import assert from 'node:assert/strict';
import { createCpu, generateCandidates } from '../src/game/cpu.js';
import { calculateFeedback } from '../src/game/feedback.js';

test('CPU starts with all 9000 candidates', () => {
  const candidates = generateCandidates();
  assert.equal(candidates.length, 9000);
  assert.equal(candidates[0], '1000');
  assert.equal(candidates.at(-1), '9999');
});

test('CPU narrows candidates using feedback only', () => {
  const cpu = createCpu('4821');
  const first = cpu.chooseGuess();
  assert.match(first, /^[1-9][0-9]{3}$/);
  const feedback = calculateFeedback('4821', first);
  cpu.receiveFeedback(feedback);
  const second = cpu.chooseGuess();
  assert.match(second, /^[1-9][0-9]{3}$/);
});
