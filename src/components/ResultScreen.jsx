import { Equal, LogOut, RotateCcw, ShieldX, Trophy } from 'lucide-react';
import Brand from './Brand.jsx';

function SecretReveal({ label, value }) {
  const chars = value ? String(value).split('') : ['—', '—', '—', '—'];
  return (
    <div className="result-secret-card">
      <span>{label}</span>
      <div className="reveal-tiles" aria-label={`${label}: ${value || 'unknown'}`}>
        {chars.map((char, index) => (
          <span key={index} className="reveal-tile">
            {char}
          </span>
        ))}
      </div>
    </div>
  );
}

function formatDuration(ms) {
  const safe = Math.max(0, ms || 0);
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function ResultScreen({
  isCpu,
  draw,
  ownWon,
  winnerName,
  ownSecret,
  opponentSecret,
  yourGuesses,
  theirGuesses,
  duration,
  rematchPending,
  onRematch,
  onHome,
}) {
  const outcomeClass = draw ? 'is-draw' : ownWon ? 'is-victory' : 'is-defeat';
  const title = draw ? 'Draw' : ownWon ? 'Victory' : 'Defeat';
  const subtitle = draw
    ? 'Both players solved the secret in the same number of guesses.'
    : ownWon
      ? 'You deduced the secret first.'
      : `${winnerName} cracked your secret first.`;

  const Icon = draw ? Equal : ownWon ? Trophy : ShieldX;

  return (
    <main className={`app-screen result-screen ${outcomeClass}`}>
      <header className="top-bar">
        <Brand compact />
        <button type="button" className="btn-icon" onClick={onHome} aria-label="Return home" title="Return home">
          <LogOut size={16} />
        </button>
      </header>

      <div className="result-stage">
        <section className="result-panel screen-animate">
          <div className="result-emblem" aria-hidden="true">
            <Icon size={24} />
          </div>
          <p className="eyebrow">Final deduction</p>
          <h1 className="result-title">{title}</h1>
          <p className="result-subtitle">{subtitle}</p>

          <div className="result-secrets">
            <SecretReveal label="Your secret" value={ownSecret} />
            <SecretReveal label={isCpu ? "Mind's secret" : "Opponent's secret"} value={opponentSecret} />
          </div>

          <div className="result-stats">
            <div className="result-stat">
              <strong>{yourGuesses}</strong>
              <span>Your guesses</span>
            </div>
            <div className="result-stat">
              <strong>{formatDuration(duration)}</strong>
              <span>Duration</span>
            </div>
            <div className="result-stat">
              <strong>{theirGuesses}</strong>
              <span>Their guesses</span>
            </div>
          </div>

          <div className="result-actions">
            <button type="button" className="btn-primary" onClick={onRematch}>
              <RotateCcw size={16} />
              {rematchPending ? 'Waiting for opponent…' : isCpu ? 'Play again' : 'Request rematch'}
            </button>
            <button type="button" className="btn-secondary" onClick={onHome}>
              Return home
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
