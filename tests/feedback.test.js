import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFeedback, getNumberValidationError, isValidNumber } from '../src/game/feedback.js';

test('calculates feedback with duplicate-aware counting', () => {
  const cases = [
    ['1123', '1114', { correctDigits: 2, correctPositions: 2 }],
    ['4271', '1234', { correctDigits: 3, correctPositions: 1 }],
    ['5555', '5155', { correctDigits: 3, correctPositions: 3 }],
    ['1122', '2211', { correctDigits: 4, correctPositions: 0 }],
    ['1234', '1234', { correctDigits: 4, correctPositions: 4 }],
    ['1234', '5678', { correctDigits: 0, correctPositions: 0 }],
    ['1001', '1111', { correctDigits: 2, correctPositions: 2 }],
  ];
  for (const [secret, guess, expected] of cases) {
    assert.deepEqual(calculateFeedback(secret, guess), expected);
  }
});

test('rejects invalid secrets and guesses', () => {
  assert.equal(isValidNumber('123'), false);
  assert.equal(isValidNumber('0123'), false);
  assert.equal(isValidNumber('12345'), false);
  assert.throws(() => calculateFeedback('123', '1234'), TypeError);
});

test('returns clear input validation messages', () => {
  assert.equal(getNumberValidationError('12'), 'Enter exactly 4 digits.');
  assert.equal(getNumberValidationError('0123'), 'The first digit cannot be 0.');
  assert.equal(getNumberValidationError('12a4'), 'Use digits only.');
  assert.equal(getNumberValidationError('1123'), '');
});
