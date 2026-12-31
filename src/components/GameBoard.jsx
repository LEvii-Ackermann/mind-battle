import { useEffect, useRef, useState } from 'react';
import { Cpu, HelpCircle, Lock, LogOut, Mic, MicOff, NotebookPen, Send, Volume2, VolumeX } from 'lucide-react';
import Brand from './Brand.jsx';
import { getNumberValidationError } from '../game/feedback.js';

function initials(name) {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed[0].toUpperCase() : '?';
}

function DeductionSlots({ values, onChange, onClear }) {
  const inputs = useRef([]);
  const hasAny = values.some(Boolean);

  function handleKeyDown(event, index) {
    if (event.key === 'Delete') {
      event.preventDefault();
      onChange(index, '');
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      if (values[index]) onChange(index, '');
      else if (index > 0) {
        onChange(index - 1, '');
        inputs.current[index - 1]?.focus();
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 3) {
      event.preventDefault();
      inputs.current[index + 1]?.focus();
    }
  }

  return (
    <div className="console-section">
      <div className="console-label">
        <span className="console-label-left">
          <NotebookPen size={11} aria-hidden="true" />
          Deductions
        </span>
        {hasAny && (
          <button type="button" className="clear-notes-btn" onClick={onClear} title="Clear private notes">
            Clear
          </button>
        )}
      </div>
      <div className="deduction-tiles" role="group" aria-label="Your deductions">
        {values.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              inputs.current[index] = element;
            }}
            className={`deduction-tile ${digit ? 'has-value' : ''}`}
            type="text"
            inputMode="numeric"
            maxLength={1}
            autoComplete="off"
            placeholder="·"
            aria-label={`Deduction digit ${index + 1}`}
            value={digit}
            onKeyDown={(event) => handleKeyDown(event, index)}
            onChange={(event) => {
              if (/^\d?$/.test(event.target.value)) {
                onChange(index, event.target.value);
                if (event.target.value && index < 3) inputs.current[index + 1]?.focus();
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}

function GuessComposer({ disabled, waitingText, onSubmit }) {
  const [guess, setGuess] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const validationError = getNumberValidationError(guess);

  function submit() {
    setSubmitted(true);
    if (validationError || disabled) return;
    onSubmit(guess);
    setGuess('');
    setSubmitted(false);
  }

  const cursorIndex = Math.min(guess.length, 3);
  const showInvalid = submitted && Boolean(validationError);

  return (
    <form
      className="guess-composer"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="console-label">
        <label htmlFor="guess-input" className="console-label-left">
          Your guess
        </label>
        <span className={`guess-turn-hint ${!disabled ? 'is-active' : ''}`}>
          {disabled ? waitingText : 'Enter 4 digits'}
        </span>
      </div>

      <div className="guess-composer-row">
        <div
          className={`guess-tile-deck ${disabled ? 'is-disabled' : ''}`}
          onClick={() => !disabled && inputRef.current?.focus()}
        >
          <input
            ref={inputRef}
            id="guess-input"
            className="guess-native-input"
            type="text"
            value={guess}
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            aria-label="Your four-digit guess"
            aria-invalid={showInvalid}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(event) => {
              setGuess(event.target.value);
              setSubmitted(false);
            }}
          />
          {[0, 1, 2, 3].map((index) => {
            const char = guess[index] || '';
            const isCursor = !disabled && focused && index === cursorIndex && (!char || index === 3);
            const isBadChar = showInvalid && (char ? /[^0-9]/.test(char) || (index === 0 && char === '0') : true);
            return (
              <div
                key={`${index}-${char}`}
                className={`guess-tile ${char ? 'is-filled' : ''} ${isCursor ? 'is-cursor' : ''} ${isBadChar ? 'is-invalid' : ''}`}
                aria-hidden="true"
              >
                {char ? (
                  char
                ) : isCursor ? (
                  <span className="guess-tile-caret" />
                ) : (
                  <span className="guess-tile-dot" />
                )}
              </div>
            );
          })}
        </div>

        <button type="submit" className="btn-primary guess-submit-btn" disabled={disabled}>
          <Send size={15} aria-hidden="true" />
          Submit
        </button>
      </div>

      {showInvalid && (
        <p className="guess-error-inline" role="alert">
          {validationError}
        </p>
      )}
    </form>
  );
}

function HistoryPanel({ title, items, hiddenOnMobile }) {
  const ordered = items
    .map((item, idx) => ({ item, turn: idx + 1, isLatest: idx === items.length - 1 }))
    .reverse();

  return (
    <section className={`history-card ${hiddenOnMobile ? 'is-mobile-hidden' : ''}`} aria-label={title}>
      <div className="history-card-head">
        <h2>{title}</h2>
        <span className="history-count">
          {items.length} {items.length === 1 ? 'guess' : 'guesses'}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="history-empty">
          <div className="history-empty-dots" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <span>No guesses yet</span>
        </div>
      ) : (
        <>
          <div className="history-col-head" aria-hidden="true">
            <span>#</span>
            <span>Guess</span>
            <span>Digits</span>
            <span>Exact</span>
          </div>
          <div className="history-list">
            {ordered.map(({ item, turn, isLatest }) => {
              const solved = item.correctPositions === 4;
              return (
                <div
                  key={`${turn}-${item.guess}`}
                  className={`history-entry ${isLatest ? 'is-latest' : ''} ${solved ? 'is-solved' : ''}`}
                >
                  <span className="history-num">{turn}</span>
                  <strong className="history-guess-digits">{item.guess}</strong>
                  <span className={`metric-chip is-digits ${item.correctDigits > 0 ? 'has-hit' : ''}`}>
                    {item.correctDigits}
                    <small>/4</small>
                  </span>
                  <span
                    className={`metric-chip is-exact ${item.correctPositions > 0 ? 'has-hit' : ''} ${solved ? 'is-full' : ''}`}
                  >
                    {item.correctPositions}
                    <small>/4</small>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

export default function GameBoard({
  isCpu,
  online,
  names,
  myTurn,
  cpuThinking,
  ownSecret,
  deductions,
  histories,
  finalChanceFor,
  voice,
  onChangeDeduction,
  onClearDeductions,
  onSubmitGuess,
  onOpenHow,
  onLeave,
}) {
  const [mobileTab, setMobileTab] = useState('mine');
  const [unreadOpponent, setUnreadOpponent] = useState(false);
  const prevOppCount = useRef(histories[1].length);

  useEffect(() => {
    if (histories[1].length > prevOppCount.current && mobileTab !== 'opponent') {
      setUnreadOpponent(true);
    }
    prevOppCount.current = histories[1].length;
  }, [histories[1].length, mobileTab]);

  const secretChars = ownSecret ? ownSecret.split('') : ['—', '—', '—', '—'];
  const turnLabel = cpuThinking
    ? 'Mind thinking…'
    : myTurn
      ? 'Your turn'
      : `${names[1]}'s turn`;

  const finalChanceMessage =
    finalChanceFor === 0
      ? 'Your opponent solved your number. One final guess to draw!'
      : finalChanceFor === 1
        ? "Number solved! Waiting for your opponent's final guess."
        : '';

  return (
    <main className="app-screen game-screen">
      <header className="game-header">
        <div className="game-header-left">
          <Brand compact />
          <span
            className={`conn-pill ${isCpu ? 'is-cpu' : online ? 'is-online' : ''}`}
            title={isCpu ? 'Computer match' : online ? 'Connected' : 'Reconnecting'}
          >
            <i aria-hidden="true" />
            <span className="conn-pill-label">
              {isCpu ? 'Computer match' : online ? 'Connected' : 'Reconnecting'}
            </span>
          </span>
        </div>

        <div className="game-header-right">
          <button type="button" className="btn-icon" onClick={onOpenHow} aria-label="How to play" title="Rules">
            <HelpCircle size={16} />
          </button>
          <button type="button" className="btn-icon" onClick={onLeave} aria-label="Leave match" title="Leave match">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <section className="game-board screen-animate">
        {finalChanceMessage && (
          <div
            className={`final-chance-banner ${finalChanceFor === 0 ? 'is-danger' : ''}`}
            role="status"
          >
            <span className="final-chance-tag">Final chance</span>
            <span>{finalChanceMessage}</span>
          </div>
        )}

        <div className="versus-bar">
          <div className={`versus-player ${myTurn ? 'is-active' : ''}`}>
            <span className="avatar is-self" aria-hidden="true">
              {initials(names[0])}
            </span>
            <div className="versus-player-text">
              <small>You</small>
              <strong>{names[0]}</strong>
            </div>
          </div>

          <div
            key={myTurn ? 'my-turn' : cpuThinking ? 'thinking' : 'opp-turn'}
            className={`turn-badge ${myTurn ? 'is-my-turn' : ''} ${cpuThinking ? 'is-thinking' : ''}`}
          >
            <i aria-hidden="true" />
            {turnLabel}
          </div>

          <div className={`versus-player is-opponent ${!myTurn ? 'is-active' : ''}`}>
            <div className="versus-player-text">
              <small>{isCpu ? 'Engine' : 'Opponent'}</small>
              <strong>{names[1]}</strong>
            </div>
            <span className={`avatar ${isCpu ? 'is-cpu' : ''}`} aria-hidden="true">
              {isCpu ? <Cpu size={15} /> : initials(names[1])}
            </span>
          </div>
        </div>

        {!isCpu && (
          <div className="voice-dock">
            <div className="voice-controls">
              <button
                type="button"
                className={`voice-btn ${voice.mic ? 'is-on' : ''}`}
                onClick={voice.toggleMic}
                aria-pressed={voice.mic}
              >
                {voice.mic ? <Mic size={14} /> : <MicOff size={14} />}
                {voice.mic ? 'Mic on' : 'Mic'}
              </button>
              <button
                type="button"
                className={`voice-btn ${voice.deaf ? 'is-muted-deaf' : ''}`}
                onClick={voice.toggleDeaf}
                aria-pressed={voice.deaf}
              >
                {voice.deaf ? <VolumeX size={14} /> : <Volume2 size={14} />}
                {voice.deaf ? 'Muted' : 'Speaker'}
              </button>
            </div>
            <div className="voice-status">
              <span>{voice.status}</span>
              {voice.error && <span className="voice-status-err">{voice.error}</span>}
            </div>
            <audio ref={voice.audio} muted={voice.deaf} />
          </div>
        )}

        <div className="duel-console">
          <div className="console-section">
            <div className="console-label">
              <span className="console-label-left">
                <Lock size={11} aria-hidden="true" />
                Your secret
              </span>
            </div>
            <div className="own-secret-tiles" aria-label={`Your secret number is ${ownSecret || 'hidden'}`}>
              {secretChars.map((ch, idx) => (
                <span key={idx} className="own-secret-digit">
                  {ch}
                </span>
              ))}
            </div>
          </div>

          <DeductionSlots
            values={deductions}
            onChange={onChangeDeduction}
            onClear={onClearDeductions}
          />

          <GuessComposer
            disabled={!myTurn || cpuThinking}
            waitingText={cpuThinking ? 'Waiting for Mind…' : "Opponent's turn"}
            onSubmit={onSubmitGuess}
          />
        </div>

        <div className="history-tabs" role="tablist" aria-label="Guess histories">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'mine'}
            className={`history-tab ${mobileTab === 'mine' ? 'is-active' : ''}`}
            onClick={() => setMobileTab('mine')}
          >
            Your guesses
            <span className="history-tab-count">{histories[0].length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'opponent'}
            className={`history-tab ${mobileTab === 'opponent' ? 'is-active' : ''}`}
            onClick={() => {
              setMobileTab('opponent');
              setUnreadOpponent(false);
            }}
          >
            {isCpu ? 'Mind' : 'Opponent'}
            <span className="history-tab-count">{histories[1].length}</span>
            {unreadOpponent && <span className="history-tab-dot" aria-label="New guess" />}
          </button>
        </div>

        <div className="histories-arena">
          <HistoryPanel
            title="Your guesses"
            items={histories[0]}
            hiddenOnMobile={mobileTab !== 'mine'}
          />
          <HistoryPanel
            title={isCpu ? "Mind's guesses" : "Opponent's guesses"}
            items={histories[1]}
            hiddenOnMobile={mobileTab !== 'opponent'}
          />
        </div>
      </section>
    </main>
  );
}
