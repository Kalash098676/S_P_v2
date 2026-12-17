let io = null;
export const setIo = (instance) => { io = instance; };

/** Sends to each user's private room. Does nothing when sockets are off. */
export const emitTo = (userIds, event, payload) => {
  const rooms = [userIds].flat().filter(Boolean).map((id) => `user:${id}`);
  if (io && rooms.length) io.to(rooms).emit(event, payload);
};

/** Drops a user's live connections, for example after a password change. */
export const disconnectUser = (userId) => io?.in(`user:${userId}`).disconnectSockets(true);
