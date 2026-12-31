import { calculateFeedback, isValidNumber } from './feedback.js';

export function submitGuess(state, seat, guess) {
  if (!isValidNumber(guess)) return { error: 'Enter exactly four digits from 1000 to 9999.' };
  if (state.phase !== 'playing') return { error: 'The match is not accepting guesses.' };
  if (state.turn !== seat) return { error: 'It is not your turn.' };
  const opponent = 1 - seat;
  if (!state.secrets[opponent]) return { error: 'Waiting for the opponent.' };
  const feedback = calculateFeedback(state.secrets[opponent], guess);
  const history = { guess, ...feedback };
  const histories = state.histories.map((items) => [...items]);
  histories[seat].push(history);
  const next = {
    ...state,
    histories,
    turn: opponent,
  };
  const solved = feedback.correctPositions === 4;
  if (state.finalChanceFor === seat) {
    return {
      state: {
        ...next,
        phase: 'result',
        winner: solved ? null : state.solvedBy,
        draw: solved,
        finalChanceFor: null,
        finishedAt: Date.now(),
      },
      feedback,
    };
  }
  if (solved) {
    if (seat === state.firstPlayer) {
      return {
        state: {
          ...next,
          turn: opponent,
          finalChanceFor: opponent,
          solvedBy: seat,
        },
        feedback,
      };
    }
    return {
      state: {
        ...next,
        phase: 'result',
        winner: seat,
        draw: false,
        finishedAt: Date.now(),
      },
      feedback,
    };
  }
  return { state: next, feedback };
}

export function createCpuMatch(playerSecret) {
  const firstPlayer = Math.random() < 0.5 ? 0 : 1;
  return {
    phase: 'playing',
    turn: firstPlayer,
    firstPlayer,
    secrets: [playerSecret, null],
    histories: [[], []],
    startedAt: Date.now(),
    finishedAt: null,
    winner: null,
    draw: false,
    finalChanceFor: null,
    solvedBy: null,
  };
}
