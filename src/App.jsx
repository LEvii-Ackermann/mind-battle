import { useEffect, useRef, useState } from 'react';
import useRoom from './hooks/useRoom.js';
import useVoice from './hooks/useVoice.js';
import { createCpu } from './game/cpu.js';
import { submitGuess } from './game/engine.js';
import HomeScreen from './components/HomeScreen.jsx';
import { HowToPlayModal, SettingsModal } from './components/Modals.jsx';
import { ConnectingScreen, FriendEntry, WaitingRoom } from './components/LobbyScreens.jsx';
import SecretSelector from './components/SecretSelector.jsx';
import GameBoard from './components/GameBoard.jsx';
import ResultScreen from './components/ResultScreen.jsx';

const randomSecret = () => String(1000 + Math.floor(Math.random() * 9000));

function readInitialInvite() {
  const url = new URL(window.location.href);
  const requested = url.searchParams.has('room');
  const code = (url.searchParams.get('room') || '').trim().toUpperCase();
  return {
    requested,
    code,
    error: requested && !/^[A-Z0-9]{6}$/.test(code)
      ? 'This invitation link has an invalid room code.'
      : '',
  };
}

function readInitialReduceMotion() {
  try {
    const saved = localStorage.getItem('mind-battle-reduce-motion');
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return false;
}

export default function App() {
  const [initialInvite] = useState(readInitialInvite);
  const [screen, setScreen] = useState(() => initialInvite.requested ? 'friend' : 'home');
  const [how, setHow] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(readInitialReduceMotion);
  const [lobbyName, setLobbyName] = useState('');
  const [joinCode, setJoinCode] = useState(initialInvite.code);
  const [inviteError, setInviteError] = useState(initialInvite.error);
  const [cpuState, setCpuState] = useState(null);
  const [cpuThinking, setCpuThinking] = useState(false);
  const [deductions, setDeductions] = useState(['', '', '', '']);
  const cpuRef = useRef(null);
  const room = useRoom();

  useEffect(() => {
    try {
      localStorage.setItem('mind-battle-reduce-motion', String(reduceMotion));
    } catch {
      // ignore storage errors
    }
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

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

  const overlays = (
    <>
      {how && <HowToPlayModal onClose={() => setHow(false)} />}
      {settingsOpen && (
        <SettingsModal
          reduceMotion={reduceMotion}
          onToggleReduceMotion={() => setReduceMotion((value) => !value)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </>
  );

  if (screen === 'home') {
    return (
      <>
        {overlays}
        <HomeScreen
          onPlayCpu={() => setScreen('cpu-name')}
          onPlayFriend={() => setScreen('friend')}
          onOpenHow={() => setHow(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </>
    );
  }

  if (screen === 'cpu-name') {
    return (
      <SecretSelector
        title="Choose your secret"
        onBack={() => setScreen('home')}
        onConfirm={(secret) => {
          startCpu(secret);
          setScreen('cpu-game');
        }}
      />
    );
  }

  if (screen === 'friend') {
    return (
      <FriendEntry
        lobbyName={lobbyName}
        joinCode={joinCode}
        error={inviteError || room.error}
        onChangeName={setLobbyName}
        onChangeCode={(val) => {
          setJoinCode(val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
          setInviteError('');
        }}
        onCreate={() => room.request('create', { name: lobbyName.trim() })}
        onJoin={() => room.request('join', { name: lobbyName.trim(), code: joinCode })}
        onBack={() => setScreen('home')}
      />
    );
  }

  if ((screen === 'lobby' && !room.state) || room.state?.phase === 'lobby' || room.state?.phase === 'choosing') {
    const lobbyState = room.state;
    if (!lobbyState) return <ConnectingScreen onBack={leaveAll} />;
    if (lobbyState.phase === 'choosing') {
      return lobbyState.ownSecret ? (
        <SecretSelector waiting onBack={leaveAll} />
      ) : (
        <SecretSelector
          title="Choose your secret"
          onBack={leaveAll}
          onConfirm={(secret) => room.request('confirmSecret', { secret })}
        />
      );
    }
    return (
      <WaitingRoom
        code={lobbyState.code}
        players={lobbyState.players}
        onLeave={leaveAll}
      />
    );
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
    const rematchPending = !isCpu && Boolean(room.state?.rematch?.[room.state?.seat ?? 0]);

    return (
      <ResultScreen
        isCpu={isCpu}
        draw={Boolean(state.draw)}
        ownWon={ownWon}
        winnerName={winnerName}
        ownSecret={ownSecret}
        opponentSecret={opponentSecret}
        yourGuesses={state.histories?.[0]?.length || 0}
        theirGuesses={state.histories?.[1]?.length || 0}
        duration={duration}
        rematchPending={rematchPending}
        onRematch={() => (isCpu ? setScreen('cpu-name') : room.request('rematch'))}
        onHome={leaveAll}
      />
    );
  }

  const myTurn = isCpu ? state.turn === 0 : state.turn === state.seat;
  const names = isCpu
    ? ['You', 'Mind']
    : [state.players?.[state.seat]?.name || 'Player', state.players?.[1 - state.seat]?.name || 'Opponent'];
  const ownSecret = isCpu ? state.secrets[0] : state.ownSecret;
  const histories = isCpu ? state.histories : [state.histories?.[0] || [], state.histories?.[1] || []];

  return (
    <>
      {overlays}
      <GameBoard
        isCpu={isCpu}
        online={room.online}
        names={names}
        myTurn={myTurn}
        cpuThinking={cpuThinking}
        ownSecret={ownSecret}
        deductions={deductions}
        histories={histories}
        finalChanceFor={state.finalChanceFor}
        voice={voice}
        onChangeDeduction={(index, value) =>
          setDeductions((current) =>
            current.map((digit, position) => (position === index ? value : digit)),
          )
        }
        onClearDeductions={() => setDeductions(['', '', '', ''])}
        onSubmitGuess={isCpu ? cpuSubmit : (guess) => room.request('guess', { guess })}
        onOpenHow={() => setHow(true)}
        onLeave={leaveAll}
      />
    </>
  );
}
