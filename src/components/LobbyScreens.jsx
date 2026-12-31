import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, LogOut, Share2 } from 'lucide-react';
import Brand from './Brand.jsx';

function initials(name) {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed[0].toUpperCase() : '?';
}

function invitationUrl(code) {
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  url.hash = '';
  return url.toString();
}

export function FriendEntry({ lobbyName, joinCode, error, onChangeName, onChangeCode, onCreate, onJoin, onBack, disabled = false }) {
  return (
    <main className="app-screen focus-screen">
      <header className="top-bar">
        <button type="button" className="btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>
        <Brand compact />
      </header>

      <div className="focus-stage">
        <section className="focus-panel screen-animate">
          <p className="eyebrow">Private multiplayer</p>
          <h1>Play with a friend</h1>
          <p className="focus-subtitle">Create a private room or join with a six-character code.</p>

          <div className="field-group">
            <label className="field-label" htmlFor="lobby-name">
              Display name
            </label>
            <input
              id="lobby-name"
              className="field-input"
              value={lobbyName}
              maxLength={16}
              autoComplete="nickname"
              onChange={(event) => onChangeName(event.target.value)}
              placeholder="Enter your name"
            />
          </div>

          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={disabled || !lobbyName.trim()}
            onClick={onCreate}
          >
            Create private room
          </button>

          <div className="field-divider">
            <span>or join</span>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="room-code-input">
              Room code
            </label>
            <input
              id="room-code-input"
              className="field-input is-code"
              value={joinCode}
              maxLength={6}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => onChangeCode(event.target.value)}
              placeholder="ABC123"
            />
          </div>

          <button
            type="button"
            className="btn-secondary"
            style={{ width: '100%' }}
            disabled={disabled || !lobbyName.trim() || joinCode.length !== 6}
            onClick={onJoin}
          >
            Join room
          </button>

          {error && <p className="field-error" role="alert">{error}</p>}
        </section>
      </div>
    </main>
  );
}

export function WaitingRoom({ code, players, onLeave }) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const copyTimers = useRef({});

  useEffect(() => () => {
    Object.values(copyTimers.current).forEach(clearTimeout);
  }, []);

  const invitation = invitationUrl(code);

  function copyCode() {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    clearTimeout(copyTimers.current.code);
    copyTimers.current.code = setTimeout(() => setCopiedCode(false), 1800);
  }

  function shareInvite() {
    if (navigator.share) {
      navigator.share({ title: 'Mind Battle', url: invitation }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(invitation).catch(() => {});
      setCopiedInvite(true);
      clearTimeout(copyTimers.current.invite);
      copyTimers.current.invite = setTimeout(() => setCopiedInvite(false), 1800);
    }
  }

  const seats = [players?.[0] || null, players?.[1] || null];
  const full = players?.length >= 2;

  return (
    <main className="app-screen focus-screen">
      <header className="top-bar">
        <Brand compact />
        <button type="button" className="btn-ghost" onClick={onLeave} aria-label="Leave room">
          <LogOut size={15} />
          <span className="btn-ghost-label">Leave</span>
        </button>
      </header>

      <div className="focus-stage">
        <section className="focus-panel screen-animate">
          <p className="eyebrow">Private room</p>
          <h1>Invite your opponent</h1>
          <p className="focus-subtitle">Share this code so your friend can join the match.</p>

          <button type="button" className="room-code-box" onClick={copyCode} title="Copy room code">
            <div className="room-code-meta">
              <span>Room code</span>
              <strong>{code}</strong>
            </div>
            <span className={`room-code-action ${copiedCode ? 'is-copied' : ''}`}>
              {copiedCode ? <Check size={15} /> : <Copy size={15} />}
              {copiedCode ? 'Copied' : 'Copy'}
            </span>
          </button>

          <button type="button" className="btn-secondary lobby-share-btn" onClick={shareInvite}>
            {copiedInvite ? <Check size={16} /> : <Share2 size={16} />}
            {copiedInvite ? 'Invitation link copied' : 'Share invitation'}
          </button>

          <div className="lobby-players">
            {seats.map((player, index) => {
              if (!player) {
                return (
                  <div className="lobby-player-row is-empty" key={index}>
                    <span className="avatar" aria-hidden="true">?</span>
                    <div className="lobby-player-info">
                      <strong style={{ color: 'var(--text-muted)' }}>Waiting for player</strong>
                      <span>Seat {index + 1}</span>
                    </div>
                    <span className="status-badge is-waiting">
                      <i aria-hidden="true" />
                      Open
                    </span>
                  </div>
                );
              }
              return (
                <div className={`lobby-player-row ${player.connected ? '' : 'is-disconnected'}`} key={index}>
                  <span className={`avatar ${index === 0 ? 'is-self' : ''}`} aria-hidden="true">
                    {initials(player.name)}
                  </span>
                  <div className="lobby-player-info">
                    <strong>{player.name || 'Player'}</strong>
                    <span>Seat {index + 1}</span>
                  </div>
                  <span className={`status-badge ${player.connected ? 'is-online' : 'is-offline'}`}>
                    <i aria-hidden="true" />
                    {player.connected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="lobby-status-line" role="status">
            <i aria-hidden="true" />
            {full ? 'Both players connected. Starting secret selection…' : 'Waiting for your opponent to join…'}
          </p>
        </section>
      </div>
    </main>
  );
}

export function ConnectingScreen({ onBack, title = 'Joining room…', message = 'Establishing a connection to the match server.' }) {
  return (
    <main className="app-screen focus-screen">
      <header className="top-bar">
        <Brand compact />
        {onBack && (
          <button type="button" className="btn-ghost" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>Back</span>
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
          <p className="eyebrow">Connecting</p>
          <h1>{title}</h1>
          <p className="focus-subtitle" style={{ marginBottom: 0 }}>
            {message}
          </p>
        </section>
      </div>
    </main>
  );
}
