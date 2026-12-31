import { useState } from 'react';
import { ArrowRight, Cpu, HelpCircle, Lock, Settings, Users } from 'lucide-react';
import Brand from './Brand.jsx';

const CIPHER_ROWS = [
  { digits: '4827', correctDigits: 2, correctPositions: 1 },
  { digits: '4193', correctDigits: 2, correctPositions: 0 },
  { digits: '8562', correctDigits: 3, correctPositions: 2 },
];

const CIPHER_PEEK = ['7', '5', '2', '8'];

export default function HomeScreen({ onPlayCpu, onPlayFriend, onOpenHow, onOpenSettings, notice }) {
  const [peekIndex, setPeekIndex] = useState(null);

  return (
    <main className="app-screen home-screen">
      <header className="top-bar">
        <Brand />
        <div className="top-bar-actions">
          <button type="button" className="btn-ghost" onClick={onOpenHow} aria-label="How to play">
            <HelpCircle size={16} />
            <span className="btn-ghost-label">How to play</span>
          </button>
          <button type="button" className="btn-icon" onClick={onOpenSettings} aria-label="Settings" title="Settings">
            <Settings size={16} />
          </button>
        </div>
      </header>

      <section className="home-stage screen-animate">
        <div className="home-hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-rule" aria-hidden="true" />
            Four-digit deduction
          </p>
          <h1 className="home-title">
            Read the code.
            <br />
            <em>Outthink</em> first.
          </h1>
          <p className="home-lead">
            Each player guards a private four-digit number. Every guess reveals just enough to narrow the possibilities—nothing more.
          </p>

          <div className="home-modes">
            <button type="button" className="mode-btn is-primary" onClick={onPlayCpu}>
              <span className="mode-btn-icon" aria-hidden="true">
                <Cpu size={20} />
              </span>
              <span className="mode-btn-text">
                <strong>Play vs Computer</strong>
                <small>Face the deduction engine</small>
              </span>
              <ArrowRight className="mode-btn-arrow" size={18} aria-hidden="true" />
            </button>

            <button type="button" className="mode-btn" onClick={onPlayFriend}>
              <span className="mode-btn-icon" aria-hidden="true">
                <Users size={20} />
              </span>
              <span className="mode-btn-text">
                <strong>Play with Friend</strong>
                <small>Private room with voice chat</small>
              </span>
              <ArrowRight className="mode-btn-arrow" size={18} aria-hidden="true" />
            </button>

            <button type="button" className="mode-btn is-disabled" disabled>
              <span className="mode-btn-icon" aria-hidden="true">
                <Lock size={18} />
              </span>
              <span className="mode-btn-text">
                <strong>Play Online</strong>
                <small>Public matchmaking</small>
              </span>
              <span className="mode-soon">Soon</span>
            </button>
          </div>
        </div>

        <aside className="cipher-showcase" aria-hidden="true">
          <div className="cipher-label">
            <span>Hidden sequence</span>
            <span className="cipher-label-dot">
              <i />
              {peekIndex !== null ? 'Signal detected' : 'Encrypted'}
            </span>
          </div>

          <div className="cipher-secret-row">
            {CIPHER_PEEK.map((digit, index) => {
              const lit = peekIndex === index;
              return (
                <div
                  key={index}
                  className={`cipher-tile ${lit ? 'is-lit' : 'is-hidden'}`}
                  onMouseEnter={() => setPeekIndex(index)}
                  onMouseLeave={() => setPeekIndex(null)}
                >
                  {lit ? digit : '•'}
                </div>
              );
            })}
          </div>

          <div className="cipher-divider" />

          <div className="cipher-history">
            {CIPHER_ROWS.map((row, index) => (
              <div key={row.digits} className={`cipher-row ${index === CIPHER_ROWS.length - 1 ? 'is-active' : ''}`}>
                <span className="cipher-row-digits">{row.digits}</span>
                <span className="cipher-row-metrics">
                  <span className="cipher-pill digits">{row.correctDigits}D</span>
                  <span className="cipher-pill exact">{row.correctPositions}P</span>
                </span>
              </div>
            ))}
          </div>

          <div className="cipher-hint">
            <span>
              <i className="dot-digits" />
              Correct digits
            </span>
            <span>
              <i className="dot-exact" />
              Exact positions
            </span>
          </div>
        </aside>
      </section>

      {notice && <p className="home-notice" role="status">{notice}</p>}

      <footer className="home-footer">
        <span>1000–9999</span>
        <i aria-hidden="true" />
        <span>2 Players</span>
        <i aria-hidden="true" />
        <span>Equal Turns</span>
      </footer>
    </main>
  );
}
