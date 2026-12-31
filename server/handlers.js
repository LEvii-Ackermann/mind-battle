export function registerHandlers(io, rooms) {
  io.on('connection', (socket) => {
    const send = (event, data) => socket.emit(event, data);
    const session = { token: null };
    const windows = new Map();
    const limits = { create: 5, join: 8, resume: 8, confirmSecret: 8, guess: 20, rematch: 6, signal: 80, leave: 8 };

    function allow(event) {
      const now = Date.now();
      const window = windows.get(event);
      if (!window || now - window.start >= 10000) {
        windows.set(event, { start: now, count: 1 });
        return true;
      }
      if (window.count >= (limits[event] || 12)) return false;
      window.count++;
      return true;
    }

    function on(event, fn) {
      socket.on(event, (data, ack) => {
        let result;
        try {
          if (!allow(event)) result = { error: 'Too many requests. Please wait a moment.' };
          else if (data !== undefined && (!data || typeof data !== 'object' || Array.isArray(data))) result = { error: 'Invalid request.' };
          else result = fn(data || {});
          if (!result || typeof result !== 'object') result = { error: 'Request could not be completed.' };
          if (result.token) {
            if (session.token && session.token !== result.token) rooms.leave(session.token);
            session.token = result.token;
          }
        } catch (error) {
          console.error(`Socket action failed: ${event}`, error instanceof Error ? error.message : 'Unknown error');
          result = { error: 'The request could not be completed.' };
        }
        if (typeof ack === 'function') ack(result);
      });
    }

    on('create', (data) => rooms.create(data.name, send));
    on('join', (data) => rooms.join(data.code, data.name, send));
    on('resume', (data) => rooms.resume(data.token, send));
    on('confirmSecret', (data) => rooms.confirmSecret(session.token, data.secret, send));
    on('guess', (data) => rooms.guess(session.token, data.guess, send));
    on('rematch', () => rooms.rematch(session.token, send));
    on('signal', (data) => rooms.signal(session.token, data, send));
    on('leave', (data) => {
      const token = data.token || session.token;
      if (token) rooms.leave(token, session.token === token ? send : undefined);
      if (session.token === token) session.token = null;
      return {};
    });
    socket.once('disconnect', () => {
      if (session.token) rooms.drop(session.token, send);
    });
  });
}
