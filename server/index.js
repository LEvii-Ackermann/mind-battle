import { createHmac } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { registerHandlers } from './handlers.js';
import { createRooms } from './rooms.js';

const env = process.env;
const directory = dirname(fileURLToPath(import.meta.url));
const distDirectory = join(directory, '..', 'dist');
const list = (value) => value ? value.split(',').map((item) => item.trim()).filter(Boolean) : [];
function integerSetting(name, fallback, min, max) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`${name} must be an integer from ${min} to ${max}.`);
  return value;
}
function parseOrigins(values) {
  return values.map((value) => {
    let url;
    try { url = new URL(value); } catch { throw new Error('ALLOWED_ORIGINS must contain valid origins.'); }
    if (url.origin !== value.replace(/\/$/, '')) throw new Error('ALLOWED_ORIGINS entries must be origins without paths.');
    return url.origin;
  });
}

const port = integerSetting('PORT', 3002, 1, 65535);
const maxRooms = integerSetting('MAX_ACTIVE_ROOMS', 500, 1, 5000);
const maxConnections = integerSetting('MAX_CONNECTIONS', 1000, 1, 10000);
const turnTtlSeconds = integerSetting('TURN_TTL_SECONDS', 3600, 60, 86400);
const allowedOrigins = parseOrigins(list(env.ALLOWED_ORIGINS));
const stunUrls = list(env.STUN_URLS === undefined ? 'stun:stun.l.google.com:19302' : env.STUN_URLS);
const turnUrls = list(env.TURN_URLS);
const turnSharedSecret = env.TURN_SHARED_SECRET || '';
if (turnUrls.length && turnSharedSecret.length < 32) throw new Error('TURN_SHARED_SECRET is required and must be at least 32 characters when TURN_URLS is set.');
if (!turnUrls.length && turnSharedSecret) throw new Error('TURN_URLS must be set when TURN_SHARED_SECRET is configured.');
if (!existsSync(join(distDirectory, 'index.html'))) throw new Error('Production frontend is missing. Run "npm run build" before starting the server.');

let iceCache = null;
let iceCacheExpires = 0;
function getIceServers() {
  if (iceCache && Date.now() < iceCacheExpires) return iceCache;
  iceCache = stunUrls.length ? [{ urls: stunUrls }] : [];
  if (turnUrls.length) {
    const username = `${Math.floor(Date.now() / 1000) + turnTtlSeconds}:mind-battle`;
    const credential = createHmac('sha1', turnSharedSecret).update(username).digest('base64');
    iceCache.push({ urls: turnUrls, username, credential });
  }
  iceCacheExpires = Date.now() + 60000;
  return iceCache;
}
function originAllowed(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  if (!allowedOrigins.length && env.NODE_ENV !== 'production') return true;
  try {
    const url = new URL(origin);
    if (allowedOrigins.includes(url.origin)) return true;
    const forwardedProtocol = request.headers['x-forwarded-proto']?.split(',')[0].trim();
    const requestProtocol = forwardedProtocol || (request.socket?.encrypted ? 'https' : 'http');
    return url.host.toLowerCase() === request.headers.host?.toLowerCase() && url.protocol === `${requestProtocol}:`;
  } catch {
    return false;
  }
}

const app = express();
app.disable('x-powered-by');
if (env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.use((_request, response, next) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()');
  response.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self'; media-src 'self' blob:");
  if (_request.secure) response.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.get('/healthz', (_request, response) => response.status(200).json({ status: 'ok' }));
app.use(express.static(distDirectory, { index: false, maxAge: '1h' }));
app.get(/.*/, (_request, response) => response.sendFile(join(distDirectory, 'index.html')));

const http = createServer(app);
const io = new Server(http, {
  maxHttpBufferSize: 32000,
  cors: allowedOrigins.length ? { origin: allowedOrigins } : undefined,
  allowRequest: (request, done) => done(null, originAllowed(request)),
});
io.use((socket, next) => {
  if (io.of('/').sockets.size >= maxConnections) return next(new Error('Server capacity reached.'));
  next();
});
const rooms = createRooms({ getIceServers, maxRooms });
registerHandlers(io, rooms);
http.on('error', (error) => {
  console.error('HTTP server failed:', error.message);
  process.exit(1);
});
http.listen(port, '0.0.0.0', () => console.log(`Mind Battle listening on 0.0.0.0:${port}`));

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  rooms.closeAll();
  const forceExit = setTimeout(() => process.exit(1), 10000);
  forceExit.unref();
  io.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
