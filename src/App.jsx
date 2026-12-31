import { useEffect, useRef, useState } from 'react';
import { Copy, Gamepad2, HelpCircle, Home as HomeIcon, Mic, MicOff, Volume2, VolumeX, Share2, LogOut, RotateCcw, Sparkles, Users } from 'lucide-react';
import useRoom from './hooks/useRoom.js';
import useVoice from './hooks/useVoice.js';
import { getNumberValidationError } from './game/feedback.js';
import { createCpu } from './game/cpu.js';
import { submitGuess } from './game/engine.js';

const randomSecret = () => String(1000 + Math.floor(Math.random() * 9000));

function Brand({ compact = false }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}><span className="brand-symbol" aria-hidden="true"><i /><i /><i /><i /></span><span>Mind Battle</span></div>;
}

function SecretSelector({ title = 'Choose your secret', onConfirm, waiting = false }) {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [submitted, setSubmitted] = useState(false);
  const value = digits.join('');
  const validationError = getNumberValidationError(value);
  const inputRef = useRef([]);

  function setDigit(index, digit) {
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setSubmitted(false);
    if (digit && index < 3) inputRef.current[index + 1]?.focus();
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
      }
    }
  }

  function confirm() {
    setSubmitted(true);
    if (!validationError) onConfirm(value);
  }

  function generateRandom() {
    setDigits(randomSecret().split(''));
    setSubmitted(false);
  }

  if (waiting) return (
    <main className="screen secret-screen"><Brand /><section className="waiting-panel"><div className="pulse-grid" aria-hidden="true">{[0,1,2,3].map((n) => <span key={n} />)}</div><p className="eyebrow">Secret locked</p><h1>Waiting for your opponent</h1><p>Your number is private and cannot be changed.</p></section></main>
  );

  return (
    <main className="screen secret-screen"><Brand /><section className="secret-panel">
      <p className="eyebrow">Private selection</p><h1>{title}</h1><p className="subtitle">Choose four digits. Each position is private.</p>
      <div className="digit-row" role="group" aria-label="Four digit secret number">
        {digits.map((digit, index) => <input key={index} ref={(element) => { inputRef.current[index] = element; }} className="digit-input" type="text" value={digit} inputMode="numeric" maxLength={1} aria-label={`Digit ${index + 1}`} onKeyDown={(event) => handleKeyDown(event, index)} onChange={(event) => setDigit(index, event.target.value)} />)}
      </div>
      <div className="keypad" aria-label="Numeric keypad">
        {['1','2','3','4','5','6','7','8','9','','0','del'].map((key, index) => {
          if (!key) return <span key={index} />;
          return <button key={key} type="button" onClick={() => {
            if (key === 'del') { const last = [...digits].map(Boolean).lastIndexOf(true); if (last >= 0) setDigit(last, ''); }
            else { const empty = digits.findIndex((digit) => !digit); if (empty >= 0) setDigit(empty, key); else setDigit(3, key); }
            setSubmitted(false);
          }}>{key === 'del' ? '⌫' : key}</button>;
        })}
      </div>
      {submitted && validationError && <p className="field-error">{validationError}</p>}
      <div className="secret-actions"><button type="button" className="secondary-button" onClick={generateRandom}>Generate random</button><button type="button" className="primary-button" onClick={confirm}>Confirm secret</button></div>
    </section></main>
  );
}

function DeductionSlots({ values, onChange }) {
  const inputs = useRef([]);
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
    }
  }
  return <div className="deductions-control">
    <div className="hidden-number" role="group" aria-label="Your deductions">
      {values.map((digit, index) => <input
        key={index}
        ref={(element) => { inputs.current[index] = element; }}
        type="text"
        inputMode="numeric"
        maxLength={1}
        aria-label={`Deduction digit ${index + 1}`}
        value={digit}
        onKeyDown={(event) => handleKeyDown(event, index)}
        onChange={(event) => {
          if (/^\d?$/.test(event.target.value)) {
            onChange(index, event.target.value);
            if (event.target.value && index < 3) inputs.current[index + 1]?.focus();
          }
        }}
      />)}
    </div>
    <small>Mark digits you think are correct.</small>
  </div>;
}

function History({ title, items }) {
  return <section className="history-panel"><div className="history-heading"><span>{title}</span><span>{items.length} guesses</span></div>{items.length === 0 ? <div className="history-empty">No guesses yet</div> : <div className="history-table"><div className="history-row history-labels"><span>Guess</span><span>Digits</span><span>Positions</span></div>{items.map((item, index) => <div className="history-row" key={`${item.guess}-${index}`}><strong>{item.guess}</strong><span><b>{item.correctDigits}</b> / 4</span><span><b>{item.correctPositions}</b> / 4</span></div>)}</div>}</section>;
}

function HowToPlay({ onClose }) {
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="How to play"><section className="how-panel"><button type="button" className="icon-button modal-close" onClick={onClose} aria-label="Close"><LogOut size={18} /></button><p className="eyebrow">The rules</p><h2>Deduce their number</h2><p>Correct Digits counts matching occurrences anywhere. Correct Positions counts matches in the exact place.</p><div className="example-block"><div><span>Secret</span><strong>1123</strong></div><div><span>Guess</span><strong>1114</strong></div><div className="example-result"><span>Result</span><strong>2 digits · 2 positions</strong></div></div><p className="rule-note">Repetition matters: the extra 1 in <strong>1114</strong> does not create a third matching occurrence.</p><button type="button" className="primary-button" onClick={onClose}>Start playing</button></section></div>;
}

export default function App() {
  const [screen, setScreen] = useState('home');
  const [how, setHow] = useState(false);
  const [lobbyName, setLobbyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [cpuState, setCpuState] = useState(null);
  const [cpuThinking, setCpuThinking] = useState(false);
  const [deductions, setDeductions] = useState(['', '', '', '']);
  const cpuRef = useRef(null);
  const room = useRoom();

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('room');
    if (code) setJoinCode(code.toUpperCase());
  }, []);

  useEffect(() => {
    if (room.state?.phase === 'lobby' || room.state?.phase === 'choosing') setScreen('lobby');
  }, [room.state?.phase]);

  useEffect(() => {
    if (room.state?.phase === 'choosing') setDeductions(['', '', '', '']);
  }, [room.state?.phase]);

  function startCpu(secret) {
    const cpuSecret = randomSecret();
    cpuRef.current = createCpu(cpuSecret);
    setDeductions(['', '', '', '']);
    setCpuState({
      phase: 'playing',
      turn: Math.random() < 0.5 ? 0 : 1,
      secrets: [secret, cpuSecret],
      histories: [[], []],
      startedAt: Date.now(),
      finishedAt: null,
      winner: null,
    });
  }

  useEffect(() => {
    if (!cpuState || cpuState.phase !== 'playing' || cpuState.turn !== 1) return;
    setCpuThinking(true);
    const timer = setTimeout(() => {
      const guess = cpuRef.current.chooseGuess();
      const result = submitGuess(cpuState, 1, guess);
      if (result.error) return setCpuThinking(false);
      cpuRef.current.receiveFeedback(result.feedback);
      setCpuState({
        ...result.state,
        secrets: cpuState.secrets,
      });
      setCpuThinking(false);
    }, 900);
    return () => clearTimeout(timer);
  }, [cpuState]);

  function cpuSubmit(guess) {
    const result = submitGuess(cpuState, 0, guess);
    if (!result.error) setCpuState(result.state);
  }

  function leaveAll() {
    if (screen === 'lobby' || room.state) room.leave();
    setCpuState(null);
    setScreen('home');
  }

  const isCpu = screen === 'cpu-game';
  const state = isCpu ? cpuState : room.state;
  const voice = useVoice(room.socket, {
    peer: !isCpu && state?.phase === 'playing' && state.players?.length === 2,
    host: !isCpu && state?.seat === 0,
    iceServers: state?.iceServers || [],
  });

  if (screen === 'home') return (
    <main className="home-screen">
      {how && <HowToPlay onClose={() => setHow(false)} />}
      <header className="home-header"><Brand /><div className="header-actions"><button type="button" className="text-button" onClick={() => setHow(true)}><HelpCircle size={17} />How to play</button><button type="button" className="icon-button" aria-label="Home"><HomeIcon size={18} /></button></div></header>
      <section className="hero">
        <div className="hero-copy"><p className="eyebrow"><span />A game of deduction</p><h1>Read the number.<br /><em>Outthink</em> the player.</h1><p className="hero-description">A private four-digit number. Every guess reveals just enough. Discover the secret before your opponent discovers yours.</p></div>
        <div className="mode-grid">
          <button type="button" className="mode-card primary-mode" onClick={() => setScreen('cpu-name')}><span className="mode-icon"><Gamepad2 size={22} /></span><span className="mode-copy"><strong>Play vs Computer</strong><small>Challenge the deduction engine</small></span><span className="mode-arrow">→</span></button>
          <button type="button" className="mode-card" onClick={() => setScreen('friend')}><span className="mode-icon"><Users size={22} /></span><span className="mode-copy"><strong>Play with Friend</strong><small>Create or join a private room</small></span><span className="mode-arrow">→</span></button>
          <button type="button" className="mode-card disabled-mode" disabled><span className="mode-icon"><Sparkles size={22} /></span><span className="mode-copy"><strong>Play Online</strong><small>Random matchmaking</small></span><span className="coming-soon">Coming soon</span></button>
        </div>
      </section>
      <footer className="home-footer"><span>4 digits</span><i /><span>2 players</span><i /><span>Pure deduction</span></footer>
    </main>
  );

  if (screen === 'cpu-name') return <SecretSelector title="Choose your secret" onConfirm={(secret) => { startCpu(secret); setScreen('cpu-game'); }} />;

  if (screen === 'friend') return (
    <main className="screen lobby-entry"><button type="button" className="back-button" onClick={() => setScreen('home')}>← Back</button><Brand /><section className="entry-panel"><p className="eyebrow">Private multiplayer</p><h1>Play with a friend</h1>
      <label>Display name<input value={lobbyName} maxLength={16} onChange={(event) => setLobbyName(event.target.value)} placeholder="Your name" /></label>
      <button type="button" className="primary-button" disabled={!lobbyName.trim()} onClick={() => room.request('create', { name: lobbyName.trim() })}>Create room</button>
      <div className="divider"><span>or join</span></div>
      <label>Room code<input value={joinCode} maxLength={6} onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,6))} placeholder="ABC123" /></label>
      <button type="button" className="secondary-button" disabled={!lobbyName.trim() || joinCode.length !== 6} onClick={() => room.request('join', { name: lobbyName.trim(), code: joinCode })}>Join room</button>
      {room.error && <p className="field-error">{room.error}</p>}
    </section></main>
  );

  if ((screen === 'lobby' && !room.state) || room.state?.phase === 'lobby' || room.state?.phase === 'choosing') {
    const state = room.state;
    if (!state) return <main className="screen"><Brand /><section className="waiting-panel"><h1>Connecting…</h1></section></main>;
    if (state.phase === 'choosing') return state.ownSecret ? <SecretSelector waiting /> : <SecretSelector title="Choose your secret" onConfirm={(secret) => room.request('confirmSecret', { secret })} />;
    const invitation = `${window.location.origin}${window.location.pathname}?room=${state.code}`;
    return <main className="screen lobby-screen"><Brand /><section className="room-panel"><p className="eyebrow">Private room</p><h1>Invite your opponent</h1><button type="button" className="room-code" onClick={() => navigator.clipboard?.writeText(state.code)} title="Copy room code"><span>Room code</span><strong>{state.code}</strong><Copy size={18} /></button><button type="button" className="secondary-button share-button" onClick={() => navigator.share ? navigator.share({ title: 'Mind Battle', url: invitation }) : navigator.clipboard?.writeText(invitation)}><Share2 size={17} />Share invitation</button><div className="player-list">{state.players.map((player, index) => <div className={`player-row ${player.connected ? '' : 'disconnected'}`} key={index}><span className="seat-dot">{index + 1}</span><strong>{player.name || 'Waiting for player'}</strong><small>{player.connected ? 'Connected' : 'Disconnected'}</small></div>)}</div><p className="lobby-status">{state.players.length < 2 ? 'Waiting for the second player…' : 'Both players connected. Select a secret number.'}</p></section></main>;
  }

  if (!state) return null;

  if (state.phase === 'result') {
    const winnerName = state.draw
      ? 'Both players'
      : isCpu
        ? (state.winner === 0 ? 'You' : 'Mind')
        : (state.players?.[state.winner === 0 ? state.seat : 1 - state.seat]?.name || 'Opponent');
    const ownWon = state.winner === 0;
    const duration = isCpu ? state.finishedAt - state.startedAt : state.duration;
    const ownSecret = isCpu ? state.secrets[0] : state.secretsForResult?.[0];
    const opponentSecret = isCpu ? state.secrets[1] : state.secretsForResult?.[1];
    return <main className="screen game-screen result-screen"><header className="game-header"><Brand compact /><button type="button" className="icon-button" onClick={leaveAll}><LogOut size={18} /></button></header><section className="result-panel"><p className="eyebrow">Final deduction</p><h1>{state.draw ? 'Draw' : ownWon ? 'Victory' : 'Defeat'}</h1><p className="winner-name">{state.draw ? 'Both players solved in the same number of guesses.' : `${winnerName} won the match`}</p><div className="revealed-secrets"><div><span>Your number</span><strong>{ownSecret}</strong></div><div><span>{isCpu ? 'Mind’s number' : 'Opponent'}</span><strong>{opponentSecret}</strong></div></div><div className="match-stats"><div><strong>{state.histories?.[0]?.length || 0}</strong><span>Your guesses</span></div><div><strong>{Math.floor((duration || 0) / 60000)}:{String(Math.floor(((duration || 0) % 60000) / 1000)).padStart(2,'0')}</strong><span>Duration</span></div><div><strong>{state.histories?.[1]?.length || 0}</strong><span>Their guesses</span></div></div><div className="result-actions">{isCpu ? <button type="button" className="primary-button" onClick={() => setScreen('cpu-name')}><RotateCcw size={17} />Rematch</button> : <button type="button" className="primary-button" onClick={() => room.request('rematch')}><RotateCcw size={17} />{room.state?.rematch?.[0] ? 'Waiting for opponent' : 'Request rematch'}</button>}<button type="button" className="secondary-button" onClick={leaveAll}>Return home</button></div></section></main>;
  }

  const cpuTurn = isCpu && state.turn === 1;
  const myTurn = isCpu ? state.turn === 0 : state.turn === state.seat;
  const names = isCpu
    ? ['You', 'Mind']
    : [state.players?.[state.seat]?.name || 'Player', state.players?.[1 - state.seat]?.name || 'Opponent'];
  const ownSecret = isCpu ? state.secrets[0] : state.ownSecret;
  const histories = isCpu ? state.histories : [state.histories?.[0] || [], state.histories?.[1] || []];
  const finalChanceMessage = state.finalChanceFor === 0
    ? 'Your opponent has solved your number. One final chance to draw!'
    : state.finalChanceFor === 1
      ? "Number solved! Waiting for your opponent's final guess."
      : '';

  return <main className="screen game-screen"><header className="game-header"><Brand compact /><div className="connection-state"><span className={room.online || isCpu ? 'online' : ''} />{isCpu ? 'Computer match' : room.online ? 'Connected' : 'Reconnecting'}</div><button type="button" className="icon-button" onClick={leaveAll} aria-label="Leave match"><LogOut size={18} /></button></header><section className={`game-board ${myTurn ? 'is-my-turn' : ''}`}>
    {finalChanceMessage && <p className="final-chance-notice" role="status">{finalChanceMessage}</p>}
    <div className="players-bar"><div className={`player-card ${myTurn ? 'active' : ''}`}><span className="player-avatar">1</span><div><small>Player</small><strong>{names[0]}</strong></div></div><div className="turn-marker"><span>{cpuThinking ? 'Mind is thinking' : myTurn ? 'Your turn' : `${names[1]} turn`}</span></div><div className={`player-card opponent ${!myTurn ? 'active' : ''}`}><div><small>Opponent</small><strong>{names[1]}</strong></div><span className="player-avatar">2</span></div></div>
    <div className="secrets-bar"><div><span>Your secret</span><strong>{ownSecret || '— — — —'}</strong></div><div className="deductions-panel"><div className="deductions-heading">Your deductions</div><DeductionSlots values={deductions} onChange={(index, value) => setDeductions((current) => current.map((digit, position) => position === index ? value : digit))} /></div></div>
    <GuessInput disabled={!myTurn || cpuThinking} onSubmit={isCpu ? cpuSubmit : (guess) => room.request('guess', { guess })} />
    {!isCpu && <div className="voice-bar"><button type="button" onClick={voice.toggleMic}>{voice.mic ? <Mic size={16} /> : <MicOff size={16} />}{voice.mic ? 'Mute' : 'Mic'}</button><button type="button" onClick={voice.toggleDeaf}>{voice.deaf ? <VolumeX size={16} /> : <Volume2 size={16} />}{voice.deaf ? 'Listen off' : 'Speaker'}</button><span>{voice.status}</span>{voice.error && <span className="field-error">{voice.error}</span>}<audio ref={voice.audio} muted={voice.deaf} /></div>}
    <div className="histories-grid"><History title="Your guesses" items={histories[0]} /><History title={isCpu ? "Mind's guesses" : 'Opponent guesses'} items={histories[1]} /></div>
  </section></main>;
}

function GuessInput({ disabled, onSubmit }) {
  const [guess, setGuess] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const validationError = getNumberValidationError(guess);
  function submit() {
    setSubmitted(true);
    if (validationError || disabled) return;
    onSubmit(guess);
    setGuess('');
    setSubmitted(false);
  }
  return <form className="guess-form" onSubmit={(event) => { event.preventDefault(); submit(); }}><label htmlFor="guess-input">Your guess</label><div><input id="guess-input" type="text" value={guess} inputMode="numeric" maxLength={4} disabled={disabled} onChange={(event) => { setGuess(event.target.value); setSubmitted(false); }} placeholder="0000" /><button type="submit" className="primary-button" disabled={disabled}>Submit guess</button></div>{submitted && validationError && <p className="field-error">{validationError}</p>}</form>;
}
