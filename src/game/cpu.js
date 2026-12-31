import { calculateFeedback } from './feedback.js';

export function generateCandidates() {
  const candidates = [];
  for (let number = 1000; number <= 9999; number++) candidates.push(String(number));
  return candidates;
}

export function createCpu(secret) {
  const candidates = generateCandidates();
  let previousGuesses = [];
  let lastGuess = null;

  function chooseGuess() {
    if (!previousGuesses.length) {
      const firstMoves = ['1234', '1122', '1235', '1188', '1456'];
      return firstMoves[Math.floor(Math.random() * firstMoves.length)];
    }

    if (candidates.length === 1) return candidates[0];
    const pool = candidates.length > 260 ? candidates.filter((_, i) => i % Math.ceil(candidates.length / 260) === 0) : candidates;
    let best = candidates[0];
    let bestScore = Infinity;
    for (const guess of pool) {
      const buckets = new Map();
      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        const key = (() => {
          const f = calculateFeedback(candidate, guess);
          return `${f.correctDigits}-${f.correctPositions}`;
        })();
        buckets.set(key, (buckets.get(key) || 0) + 1);
      }
      const worstBucket = Math.max(...buckets.values());
      if (worstBucket < bestScore || (worstBucket === bestScore && candidates.includes(guess))) {
        bestScore = worstBucket;
        best = guess;
      }
    }
    return best;
  }

  return {
    secret,
    chooseGuess() {
      lastGuess = chooseGuess();
      return lastGuess;
    },
    receiveFeedback(feedback) {
      if (lastGuess === null) return;
      previousGuesses.push({ guess: lastGuess, feedback });
      const filtered = candidates.filter((candidate) => {
        const result = calculateFeedback(candidate, lastGuess);
        return result.correctDigits === feedback.correctDigits && result.correctPositions === feedback.correctPositions;
      });
      candidates.splice(0, candidates.length, ...filtered);
    },
  };
}
