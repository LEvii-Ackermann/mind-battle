import { useEffect } from 'react';
import { X } from 'lucide-react';

function useEscapeClose(onClose) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}

export function HowToPlayModal({ onClose }) {
  useEscapeClose(onClose);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal-panel rules-modal-panel">
        <div className="modal-header rules-modal-header">
          <div>
            <p className="eyebrow">The rules</p>
            <h2 id="rules-title">How to play</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="rules-modal-scroll">
          <div className="rules-section">
          <div className="rules-metrics">
            <div className="rule-metric-card is-digits">
              <strong>
                <i aria-hidden="true" />
                Correct Digits
              </strong>
              <p>How many digits match anywhere in the secret, counting each occurrence once.</p>
            </div>
            <div className="rule-metric-card is-exact">
              <strong>
                <i aria-hidden="true" />
                Correct Positions
              </strong>
              <p>How many digits sit in the exact same position as the secret.</p>
            </div>
          </div>

          <div className="rule-example">
            <span className="rule-example-head">Repeated digits example</span>
            <div className="rule-example-grid">
              <div className="rule-example-row">
                <span>Secret</span>
                <div className="mini-tiles">
                  <span className="mini-tile is-exact">1</span>
                  <span className="mini-tile is-exact">1</span>
                  <span className="mini-tile">2</span>
                  <span className="mini-tile">3</span>
                </div>
              </div>
              <div className="rule-example-row">
                <span>Guess</span>
                <div className="mini-tiles">
                  <span className="mini-tile is-exact">1</span>
                  <span className="mini-tile is-exact">1</span>
                  <span className="mini-tile is-miss">1</span>
                  <span className="mini-tile is-miss">4</span>
                </div>
              </div>
            </div>
            <div className="rule-example-result">
              <span>The third 1 has no extra match in the secret.</span>
              <div className="rule-example-chips">
                <span className="metric-chip is-digits has-hit">
                  2<small>/4</small>
                </span>
                <span className="metric-chip is-exact has-hit">
                  2<small>/4</small>
                </span>
              </div>
            </div>
          </div>

          <ul className="rules-bullets">
            <li>
              <span><strong>Valid numbers:</strong> Four digits from 1000 to 9999. The first digit cannot be 0, and digits may repeat.</span>
            </li>
            <li>
              <span><strong>Alternating turns:</strong> You and your opponent take turns guessing each other&apos;s secret number.</span>
            </li>
            <li>
              <span><strong>Final chance &amp; draws:</strong> Both players get equal guessing opportunities. If the first player solves first, the opponent gets one final guess—solving it results in a draw.</span>
            </li>
          </ul>
          </div>
        </div>

        <button type="button" className="btn-primary rules-modal-confirm" onClick={onClose}>
          Got it
        </button>
      </section>
    </div>
  );
}

export function SettingsModal({ reduceMotion, onToggleReduceMotion, onClose }) {
  useEscapeClose(onClose);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal-panel" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">Preferences</p>
            <h2 id="settings-title">Settings</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ marginBottom: 22 }}>
          <div className="settings-row">
            <div className="settings-copy">
              <strong>Reduce motion</strong>
              <small>Minimize screen, tile, and turn transitions.</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reduceMotion}
              aria-label="Reduce motion"
              className={`toggle-switch ${reduceMotion ? 'is-on' : ''}`}
              onClick={onToggleReduceMotion}
            />
          </div>
        </div>

        <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={onClose}>
          Done
        </button>
      </section>
    </div>
  );
}

export function LeaveRoomModal({ onCancel, onConfirm }) {
  useEscapeClose(onCancel);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-room-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section className="modal-panel leave-room-modal">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Room in progress</p>
            <h2 id="leave-room-title">Leave this room?</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onCancel} aria-label="Cancel">
            <X size={18} />
          </button>
        </div>
        <p className="leave-room-copy">Leaving now will end the room for the other player.</p>
        <div className="leave-room-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>Stay</button>
          <button type="button" className="btn-primary" onClick={onConfirm}>Leave room</button>
        </div>
      </section>
    </div>
  );
}
