import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const KEY = 'mind-battle-token';

function readToken() {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

function storeToken(token) {
  try {
    localStorage.setItem(KEY, token);
    return true;
  } catch {
    return false;
  }
}

function clearToken() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Session recovery is unavailable when browser storage is disabled.
  }
}

export default function useRoom() {
  const socket = useRef(null);
  const intentionalLeave = useRef(false);
  const leaveToken = useRef(null);
  const generation = useRef(0);
  const [sessionToken, setSessionToken] = useState(readToken);
  const [resuming, setResuming] = useState(() => Boolean(sessionToken));
  const [sessionReady, setSessionReady] = useState(() => !sessionToken);
  const sessionTokenRef = useRef(sessionToken);
  sessionTokenRef.current = sessionToken;
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [closedReason, setClosedReason] = useState('');
  const [online, setOnline] = useState(false);

  const request = (event, data) => {
    if (!socket.current?.connected) return setError('Not connected. Retrying...');
    if (event === 'create' || event === 'join') {
      generation.current++;
      intentionalLeave.current = false;
      leaveToken.current = null;
      if (sessionToken) {
        socket.current.emit('leave', { token: sessionToken });
        clearToken();
        setSessionToken('');
      }
      setState(null);
      setSessionReady(false);
      setResuming(false);
      setClosedReason('');
    }
    const requestGeneration = generation.current;
    setError('');
    socket.current.timeout(8000).emit(event, data || {}, (timeout, result) => {
      if (intentionalLeave.current || requestGeneration !== generation.current) {
        if (result?.token) socket.current?.emit('leave', { token: result.token });
        return;
      }
      if (timeout || !result) {
        setError('No response from server.');
        if (event === 'resume') setResuming(false);
      }
      else if (result.error) setError(result.error);
      if (result?.token) {
        if (!storeToken(result.token)) setError('Session recovery is unavailable because browser storage is disabled.');
        setSessionToken(result.token);
        setSessionReady(true);
        setResuming(false);
      }
    });
  };

  useEffect(() => {
    const url = import.meta.env.DEV ? import.meta.env.VITE_SERVER_URL || undefined : undefined;
    const connection = io(url, { reconnection: true, reconnectionAttempts: Infinity, reconnectionDelayMax: 5000 });
    socket.current = connection;
    const forget = (reason) => {
      if (intentionalLeave.current) return;
      clearToken();
      setSessionToken('');
      setSessionReady(false);
      setResuming(false);
      setState(null);
      setError(reason);
      setClosedReason(reason);
    };
    connection.on('connect', () => {
      setOnline(true);
      if (intentionalLeave.current) {
        if (leaveToken.current) connection.emit('leave', { token: leaveToken.current });
        leaveToken.current = null;
        return;
      }
      setError('');
      const token = readToken();
      if (token) {
        setSessionReady(false);
        setResuming(true);
        const resumeGeneration = generation.current;
        connection.timeout(8000).emit('resume', { token }, (timeout, result) => {
          if (resumeGeneration !== generation.current || intentionalLeave.current) return;
          if (timeout || !result) {
            setResuming(false);
            setError('Could not confirm the saved session. Reconnecting…');
          } else if (result.error) {
            forget(result.error);
          } else {
            setSessionToken(token);
            setSessionReady(true);
            setResuming(false);
          }
        });
      } else {
        setResuming(false);
        setSessionReady(true);
      }
    });
    connection.on('disconnect', () => {
      setOnline(false);
      if (readToken()) {
        setSessionReady(false);
        setResuming(true);
      }
    });
    connection.on('connect_error', () => setError('Cannot reach the game server.'));
    connection.on('state', (nextState) => {
      if (!intentionalLeave.current) {
        setState(nextState);
        setSessionReady(true);
        setResuming(false);
      }
    });
    connection.on('closed', forget);
    connection.on('replaced', () => {
      intentionalLeave.current = true;
      leaveToken.current = null;
      generation.current++;
      setSessionReady(false);
      setResuming(false);
      setState(null);
      setError('This session is active in another tab.');
      setClosedReason('This session is active in another tab.');
    });
    const handleStorage = (event) => {
      const currentToken = sessionTokenRef.current;
      if (event.key !== KEY || !currentToken || event.newValue === currentToken) return;
      intentionalLeave.current = true;
      leaveToken.current = null;
      generation.current++;
      setSessionReady(false);
      setResuming(false);
      setState(null);
      setError('This session is active in another tab.');
      setClosedReason('This session is active in another tab.');
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      connection.disconnect();
    };
  }, []);

  const leave = () => {
    if (intentionalLeave.current) return;
    intentionalLeave.current = true;
    generation.current++;
    leaveToken.current = readToken();
    if (socket.current?.connected) {
      socket.current.emit('leave', leaveToken.current ? { token: leaveToken.current } : {});
      leaveToken.current = null;
    }
    clearToken();
    setSessionToken('');
    setSessionReady(false);
    setResuming(false);
    setState(null);
    setError('');
    setClosedReason('');
  };
  return { socket, state, error, closedReason, online, sessionToken, sessionReady, resuming, request, leave };
}
