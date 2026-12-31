import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const KEY = 'mind-battle-token';

export default function useRoom() {
  const socket = useRef(null);
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(false);

  const request = (event, data) => {
    if (!socket.current?.connected) return setError('Not connected. Retrying...');
    setError('');
    socket.current.timeout(8000).emit(event, data || {}, (timeout, result) => {
      if (timeout || !result) setError('No response from server.');
      else if (result.error) setError(result.error);
      if (result?.token) sessionStorage.setItem(KEY, result.token);
    });
  };

  useEffect(() => {
    const url = import.meta.env.DEV ? import.meta.env.VITE_SERVER_URL || undefined : undefined;
    const connection = io(url, { reconnection: true, reconnectionAttempts: Infinity, reconnectionDelayMax: 5000 });
    socket.current = connection;
    const forget = (reason) => {
      sessionStorage.removeItem(KEY);
      setState(null);
      setError(reason);
    };
    connection.on('connect', () => {
      setOnline(true);
      setError('');
      const token = sessionStorage.getItem(KEY);
      if (token) connection.emit('resume', { token }, (result) => result?.error ? forget(result.error) : undefined);
    });
    connection.on('disconnect', () => setOnline(false));
    connection.on('connect_error', () => setError('Cannot reach the game server.'));
    connection.on('state', setState);
    connection.on('closed', forget);
    return () => connection.disconnect();
  }, []);

  const leave = () => {
    request('leave');
    sessionStorage.removeItem(KEY);
    setState(null);
  };
  return { socket, state, error, online, request, leave };
}
