import { useEffect, useRef, useState } from 'react';

export default function useVoice(socket, { peer, host, iceServers }) {
  const audio = useRef(null);
  const peerConnection = useRef(null);
  const track = useRef(null);
  const chain = useRef(Promise.resolve());
  const [mic, setMic] = useState(false);
  const [deaf, setDeaf] = useState(false);
  const [status, setStatus] = useState('Voice waiting');
  const [error, setError] = useState('');

  useEffect(() => {
    const s = socket.current;
    if (!peer || !s || !window.RTCPeerConnection) return;
    const signal = (data) => s.timeout(5000).emit('signal', data);
    const make = (id) => {
      peerConnection.current?.close();
      const pc = new RTCPeerConnection({ iceServers });
      peerConnection.current = pc;
      pc.onicecandidate = (event) => event.candidate && signal({ id, candidate: event.candidate });
      pc.ontrack = (event) => {
        if (audio.current) {
          audio.current.srcObject = new MediaStream([event.track]);
          audio.current.play().catch(() => {});
        }
      };
      pc.onconnectionstatechange = () => setStatus(
        { connected: 'Voice connected', failed: 'Voice failed', disconnected: 'Voice reconnecting' }[pc.connectionState] || 'Voice connecting',
      );
      return pc;
    };
    const handle = async (message) => {
      if (message.hello) {
        if (!host) {
          signal({ hello: true, reply: true });
          return;
        }
        const id = crypto.randomUUID();
        const pc = make(id);
        await pc.setLocalDescription(await pc.createOffer());
        signal({ id, description: pc.localDescription });
      } else if (message.description) {
        let pc = peerConnection.current;
        if (!pc) pc = make(message.id);
        await pc.setRemoteDescription(message.description);
        if (message.description.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          signal({ id: message.id, description: pc.localDescription });
        }
      } else if (message.candidate) {
        await peerConnection.current?.addIceCandidate(message.candidate);
      }
    };
    const receive = (message) => { chain.current = chain.current.then(() => handle(message)).catch(() => setStatus('Voice failed')); };
    s.on('signal', receive);
    if (s.connected) signal({ hello: true });
    return () => {
      s.off('signal', receive);
      peerConnection.current?.close();
      peerConnection.current = null;
    };
  }, [peer, host, iceServers, socket]);

  async function toggleMic() {
    if (track.current) {
      track.current.enabled = !mic;
      setMic((value) => !value);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const audioTrack = stream.getAudioTracks()[0];
      track.current = audioTrack;
      peerConnection.current?.getSenders().forEach((sender) => {
        if (sender.track?.kind === 'audio') sender.replaceTrack(audioTrack);
      });
      setMic(true);
      setError('');
    } catch {
      setError(window.isSecureContext ? 'Microphone unavailable.' : 'Microphone needs HTTPS or localhost.');
    }
  }

  useEffect(() => () => track.current?.stop(), []);
  return { audio, mic, deaf, status, error, toggleMic, toggleDeaf: () => setDeaf((value) => !value), play: () => audio.current?.play().catch(() => {}) };
}
