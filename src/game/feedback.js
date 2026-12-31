export function isValidNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return false;
  const text = String(value);
  return /^[1-9][0-9]{3}$/.test(text);
}

export function getNumberValidationError(value) {
  const text = String(value);
  if (/[^0-9]/.test(text)) return 'Use digits only.';
  if (text.length !== 4) return 'Enter exactly 4 digits.';
  if (text[0] === '0') return 'The first digit cannot be 0.';
  return '';
}

export function calculateFeedback(secret, guess) {
  if (!isValidNumber(secret) || !isValidNumber(guess)) {
    throw new TypeError('Secret and guess must be four-digit numbers from 1000 to 9999.');
  }
  const secretText = String(secret);
  const guessText = String(guess);
  let correctPositions = 0;
  const secretCounts = Array(10).fill(0);
  const guessCounts = Array(10).fill(0);
  for (let i = 0; i < 4; i++) {
    if (secretText[i] === guessText[i]) correctPositions++;
    secretCounts[Number(secretText[i])]++;
    guessCounts[Number(guessText[i])]++;
  }
  let correctDigits = 0;
  for (let digit = 0; digit < 10; digit++) {
    correctDigits += Math.min(secretCounts[digit], guessCounts[digit]);
  }
  return { correctDigits, correctPositions };
}
