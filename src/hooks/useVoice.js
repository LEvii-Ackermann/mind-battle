import { useCallback, useEffect, useRef, useState } from 'react';

export default function useVoice(socket, { peer, host, iceServers }) {
  const audio = useRef(null);
  const peerConnection = useRef(null);
  const track = useRef(null);
  const iceServersRef = useRef(iceServers);
  const chain = useRef(Promise.resolve());
  const alive = useRef(true);
  const asking = useRef(false);
  const [mic, setMic] = useState(false);
  const [deaf, setDeaf] = useState(false);
  const [status, setStatus] = useState('Voice waiting');
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    iceServersRef.current = iceServers;
  }, [iceServers]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      track.current?.stop();
      track.current = null;
      peerConnection.current?.close();
      peerConnection.current = null;
    };
  }, []);

  const play = useCallback(async () => {
    const element = audio.current;
    if (!element?.srcObject) return;
    try {
      await element.play();
      setBlocked(false);
      setError((current) => current.startsWith('Browser blocked audio') ? '' : current);
    } catch (playError) {
      setBlocked(true);
      setError('Browser blocked audio playback. Tap Speaker to listen.');
      console.warn('[Mind Battle voice] Remote audio playback was blocked.', playError);
    }
  }, []);

  useEffect(() => {
    const s = socket.current;
    if (!peer || !s) {
      setStatus('Voice waiting');
      if (!peer && track.current) {
        track.current.stop();
        track.current = null;
        setMic(false);
      }
      return;
    }
    if (!window.RTCPeerConnection) {
      setStatus('Voice unsupported');
      setError('This browser does not support WebRTC voice.');
      return;
    }

    let id = null;
    let candidates = [];
    let lastOfferAt = 0;
    let active = true;

    function signal(data) {
      if (!s.connected) return;
      s.timeout(5000).emit('signal', data, (timeout, response) => {
        if (!active) return;
        if (timeout || response?.error) {
          console.warn('[Mind Battle voice] Signaling failed.', response?.error || 'No server acknowledgement.');
          setStatus('Voice reconnecting');
          setError('Voice signaling is unavailable. Gameplay can continue.');
        }
      });
    }

    function make(connectionId) {
      peerConnection.current?.close();
      id = connectionId;
      const connection = new RTCPeerConnection({ iceServers: iceServersRef.current });
      peerConnection.current = connection;
      connection.onicecandidate = (event) => {
        if (event.candidate) signal({ id: connectionId, candidate: event.candidate });
      };
      connection.onicecandidateerror = (event) => {
        console.warn('[Mind Battle voice] ICE candidate error.', {
          url: event.url,
          code: event.errorCode,
          text: event.errorText,
        });
      };
      connection.ontrack = (event) => {
        const stream = event.streams?.[0] || new MediaStream([event.track]);
        if (audio.current) {
          audio.current.srcObject = stream;
          void play();
        }
      };
      connection.onconnectionstatechange = () => {
        const state = connection.connectionState;
        console.info('[Mind Battle voice] Peer connection state:', state);
        setStatus({
          connected: 'Voice connected',
          failed: 'Voice failed',
          disconnected: 'Voice reconnecting',
        }[state] || 'Voice connecting');
        if (state === 'connected') {
          setError((current) => current.startsWith('Voice connection failed') || current.startsWith('Voice signaling') ? '' : current);
        } else if (state === 'failed') {
          console.error('[Mind Battle voice] ICE connection failed.', {
            iceConnectionState: connection.iceConnectionState,
            signalingState: connection.signalingState,
          });
          setError('Voice connection failed. Restrictive networks may require TURN.');
          if (host) {
            try {
              connection.restartIce();
              setStatus('Voice reconnecting');
            } catch (restartError) {
              console.error('[Mind Battle voice] ICE restart failed.', restartError);
            }
          } else {
            signal({ hello: true });
          }
        }
      };
      connection.oniceconnectionstatechange = () => {
        console.info('[Mind Battle voice] ICE connection state:', connection.iceConnectionState);
      };
      return connection;
    }

    async function sendDescription(connection, connectionId) {
      await connection.setLocalDescription();
      if (active && peerConnection.current === connection) {
        signal({ id: connectionId, description: connection.localDescription });
      }
    }

    async function flushCandidates(connection) {
      if (!connection.remoteDescription) return;
      const pending = candidates;
      candidates = [];
      for (const item of pending) {
        if (item.id === id) await connection.addIceCandidate(item.candidate);
      }
    }

    async function handle(message) {
      if (!active || !message) return;
      if (message.hello) {
        if (!host) {
          if (!message.reply) signal({ hello: true, reply: true });
          return;
        }
        if (Date.now() - lastOfferAt < 1000) return;
        lastOfferAt = Date.now();
        const connectionId = crypto.randomUUID();
        const connection = make(connectionId);
        connection.onnegotiationneeded = () => {
          sendDescription(connection, connectionId).catch((descriptionError) => {
            console.error('[Mind Battle voice] Could not create offer.', descriptionError);
            setStatus('Voice failed');
            setError('Could not establish voice signaling.');
          });
        };
        const transceiver = connection.addTransceiver('audio', { direction: 'sendrecv' });
        await transceiver.sender.replaceTrack(track.current);
        return;
      }

      if (message.description) {
        if (!host && message.id !== id) {
          candidates = candidates.filter((item) => item.id === message.id);
          make(message.id);
        }
        const connection = peerConnection.current;
        if (!connection || message.id !== id) return;
        await connection.setRemoteDescription(message.description);
        if (message.description.type === 'offer') {
          let transceiver = connection.getTransceivers().find((item) => item.receiver.track.kind === 'audio');
          if (!transceiver) transceiver = connection.addTransceiver('audio', { direction: 'sendrecv' });
          transceiver.direction = 'sendrecv';
          await transceiver.sender.replaceTrack(track.current);
          await connection.setLocalDescription(await connection.createAnswer());
          signal({ id, description: connection.localDescription });
        }
        await flushCandidates(connection);
        return;
      }

      if (message.candidate) {
        const connection = peerConnection.current;
        if (message.id === id && connection?.remoteDescription) {
          await connection.addIceCandidate(message.candidate);
        } else if (candidates.length < 64) {
          candidates.push(message);
        }
      }
    }

    function receive(message) {
      chain.current = chain.current.then(() => handle(message)).catch((signalError) => {
        console.error('[Mind Battle voice] Could not process signaling message.', signalError);
        setStatus('Voice failed');
        setError('Voice connection setup failed. Gameplay can continue.');
      });
    }

    function connected() {
      setStatus('Voice connecting');
      signal({ hello: true });
    }

    function disconnected() {
      console.info('[Mind Battle voice] Socket disconnected; voice signaling is paused.');
      setStatus('Voice reconnecting');
    }

    s.on('signal', receive);
    s.on('connect', connected);
    s.on('disconnect', disconnected);
    if (s.connected) connected();
    return () => {
      active = false;
      s.off('signal', receive);
      s.off('connect', connected);
      s.off('disconnect', disconnected);
      peerConnection.current?.close();
      peerConnection.current = null;
      if (audio.current) audio.current.srcObject = null;
      setStatus('Voice waiting');
    };
  }, [peer, host, socket, play]);

  async function toggleMic() {
    void play();
    if (track.current) {
      track.current.enabled = !mic;
      setMic((value) => !value);
      return;
    }
    if (asking.current) return;
    asking.current = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is unsupported.');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) throw new Error('No microphone track was provided.');
      if (!alive.current) {
        audioTrack.stop();
        return;
      }
      track.current = audioTrack;
      audioTrack.onended = () => {
        if (track.current === audioTrack) {
          track.current = null;
          setMic(false);
        }
      };
      const transceiver = peerConnection.current?.getTransceivers()
        .find((item) => item.receiver.track.kind === 'audio');
      await transceiver?.sender.replaceTrack(audioTrack);
      setMic(true);
      setError((current) => current.startsWith('Microphone') ? '' : current);
    } catch (permissionError) {
      console.warn('[Mind Battle voice] Microphone access failed.', permissionError);
      setError(window.isSecureContext
        ? 'Microphone unavailable. Check browser permission.'
        : 'Microphone needs HTTPS or localhost.');
    } finally {
      asking.current = false;
    }
  }

  function toggleDeaf() {
    if (blocked && !deaf) {
      void play();
      return;
    }
    const shouldUnmute = deaf;
    setDeaf(!deaf);
    if (shouldUnmute) void play();
  }

  return { audio, mic, deaf, status, error, blocked, toggleMic, toggleDeaf, play };
}
