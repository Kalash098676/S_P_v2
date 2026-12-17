import { Server } from 'socket.io';
import { isAllowedOrigin } from '../config/cors.js';
import { COOKIE, userFromToken } from '../modules/auth/session.js';
import { setIo } from './io.js';

const readCookie = (header = '') => header.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export function attachSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: (o, cb) => cb(null, isAllowedOrigin(o)), credentials: true },
    allowRequest: (req, cb) => cb(null, isAllowedOrigin(req.headers.origin)),
    maxHttpBufferSize: 10_000, // clients only listen, so nothing large is expected
  });
  io.use(async (socket, next) => {
    const user = await userFromToken(socket.handshake.auth?.token || readCookie(socket.handshake.headers.cookie));
    if (!user) return next(new Error('UNAUTHORIZED'));
    socket.data.userId = String(user._id);
    return next();
  });
  io.on('connection', (socket) => socket.join(`user:${socket.data.userId}`));
  setIo(io);
  return io;
}
