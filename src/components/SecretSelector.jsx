import { useRef, useState } from 'react';
import { ArrowLeft, Delete, Lock, Shuffle } from 'lucide-react';
import Brand from './Brand.jsx';
import { getNumberValidationError } from '../game/feedback.js';

const randomSecret = () => String(1000 + Math.floor(Math.random() * 9000));

export default function SecretSelector({ title = 'Choose your secret', onConfirm, waiting = false, onBack }) {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [submitted, setSubmitted] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const value = digits.join('');
  const validationError = getNumberValidationError(value);
  const inputRef = useRef([]);

  function setDigit(index, digit) {
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setSubmitted(false);
    if (digit && index < 3) {
      inputRef.current[index + 1]?.focus();
      setActiveIndex(index + 1);
    }
  }

  function handleKeyDown(event, index) {
    if (event.key === 'Delete') {
      event.preventDefault();
      setDigit(index, '');
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      if (digits[index]) setDigit(index, '');
      else if (index > 0) {
        setDigit(index - 1, '');
        inputRef.current[index - 1]?.focus();
        setActiveIndex(index - 1);
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputRef.current[index - 1]?.focus();
      setActiveIndex(index - 1);
    } else if (event.key === 'ArrowRight' && index < 3) {
      event.preventDefault();
      inputRef.current[index + 1]?.focus();
      setActiveIndex(index + 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      confirm();
    }
  }

  function confirm() {
    setSubmitted(true);
    if (!validationError) onConfirm(value);
  }

  function generateRandom() {
    setDigits(randomSecret().split(''));
    setSubmitted(false);
    setActiveIndex(3);
  }

  if (waiting) {
    return (
      <main className="app-screen focus-screen">
        <header className="top-bar">
          <Brand compact />
          {onBack && (
            <button type="button" className="btn-ghost" onClick={onBack}>
              <ArrowLeft size={15} />
              <span className="btn-ghost-label">Leave</span>
            </button>
          )}
        </header>
        <div className="focus-stage">
          <section className="focus-panel waiting-panel screen-animate">
            <div className="pulse-matrix" aria-hidden="true">
              {[0, 1, 2, 3].map((n) => (
                <span key={n} />
              ))}
            </div>
            <p className="eyebrow">
              <Lock size={11} aria-hidden="true" />
              Secret locked
            </p>
            <h1>Waiting for opponent</h1>
            <p className="focus-subtitle" style={{ marginBottom: 0 }}>
              Your number is private and cannot be changed once the match begins.
            </p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="app-screen focus-screen">
      <header className="top-bar">
        {onBack ? (
          <button type="button" className="btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>
        ) : (
          <span />
        )}
        <Brand compact />
      </header>

      <div className="focus-stage">
        <section className="focus-panel screen-animate">
          <p className="eyebrow">Private selection</p>
          <h1>{title}</h1>
          <p className="focus-subtitle">Pick four digits from 1000 to 9999. Repeats are allowed.</p>

          <div className="secret-tiles" role="group" aria-label="Four digit secret number">
            {digits.map((digit, index) => (
              <div
                key={index}
                className={`secret-tile-wrap ${activeIndex === index ? 'is-active' : ''}`}
              >
                <span className="secret-tile-index" aria-hidden="true">
                  {index + 1}
                </span>
                <input
                  ref={(element) => {
                    inputRef.current[index] = element;
                  }}
                  className={`secret-tile-input ${digit ? 'is-filled' : ''}`}
                  type="text"
                  value={digit}
                  inputMode="numeric"
                  maxLength={1}
                  autoComplete="off"
                  aria-label={`Digit ${index + 1}`}
                  onFocus={() => setActiveIndex(index)}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                  onChange={(event) => setDigit(index, event.target.value)}
                />
              </div>
            ))}
          </div>

          <div className="secret-keypad" aria-label="Numeric keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((key, index) => {
              if (!key) return <span key={index} aria-hidden="true" />;
              return (
                <button
                  key={key}
                  type="button"
                  className={`keypad-key ${key === 'del' ? 'is-del' : ''}`}
                  aria-label={key === 'del' ? 'Delete last digit' : `Enter ${key}`}
                  onClick={() => {
                    if (key === 'del') {
                      const last = [...digits].map(Boolean).lastIndexOf(true);
                      if (last >= 0) {
                        setDigit(last, '');
                        setActiveIndex(last);
                      }
                    } else {
                      const empty = digits.findIndex((digit) => !digit);
                      if (empty >= 0) setDigit(empty, key);
                      else setDigit(3, key);
                    }
                    setSubmitted(false);
                  }}
                >
                  {key === 'del' ? <Delete size={19} /> : key}
                </button>
              );
            })}
          </div>

          {submitted && validationError && (
            <p className="field-error" role="alert">
              {validationError}
            </p>
          )}

          <div className="secret-actions">
            <button type="button" className="btn-secondary" onClick={generateRandom}>
              <Shuffle size={15} />
              Random
            </button>
            <button type="button" className="btn-primary" onClick={confirm}>
              Confirm secret
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
