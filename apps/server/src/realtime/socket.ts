import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, DataEntity, LiveSnapshot, Reaction, ServerToClientEvents } from '@playgiving/shared';
import fastifyCookie from '@fastify/cookie';
import { Server } from 'socket.io';
import { playerForSession, SESSION_COOKIE } from '../auth/sessions.ts';
import type { Db } from '@playgiving/db';

/** Every event goes to one room's screens; only shared media (song audio, voice clips) tells them all. */
export type Realtime = {
  changed: (roomId: string, entity: DataEntity) => void;
  changedEverywhere: (entity: DataEntity) => void;
  live: (roomId: string, snapshot: LiveSnapshot) => void;
  reaction: (roomId: string, reaction: Reaction) => void;
  /** Disconnects every screen in a deleted room. */
  closeRoom: (roomId: string) => void;
  close: () => Promise<void>;
};

export function createRealtime(httpServer: HttpServer, { db, currentLive }: { db: Db; currentLive: (roomId: string) => LiveSnapshot }): Realtime {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, { isHost: boolean; roomId: string }>(httpServer, {
    serveClient: false,
  });

  io.use((socket, next) => {
    const cookies = fastifyCookie.parse(socket.handshake.headers.cookie ?? '');
    const player = playerForSession(db, cookies[SESSION_COOKIE]);
    if (!player) return next(new Error('Please log in first.'));
    socket.data.isHost = player.role === 'admin';
    socket.data.roomId = player.roomId;
    next();
  });

  // Each room's connections with the remote open. The TV is logged in as the host too, so being
  // the host is not enough: the remote page says when it opens and closes.
  const remotes = new Map<string, Set<string>>();
  const hostHere = (roomId: string) => (remotes.get(roomId)?.size ?? 0) > 0;
  const setRemote = (roomId: string, socketId: string, open: boolean) => {
    const before = hostHere(roomId);
    const sockets = remotes.get(roomId) ?? new Set<string>();
    if (open) sockets.add(socketId);
    else sockets.delete(socketId);
    if (sockets.size > 0) remotes.set(roomId, sockets);
    else remotes.delete(roomId);
    if (hostHere(roomId) !== before) io.to(roomId).emit('host:presence', hostHere(roomId));
  };

  io.on('connection', (socket) => {
    const { roomId } = socket.data;
    void socket.join(roomId);
    socket.emit('live:state', currentLive(roomId));
    socket.emit('host:presence', hostHere(roomId));
    socket.on('time:ping', (ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });
    socket.on('remote:presence', (open) => {
      if (socket.data.isHost) setRemote(roomId, socket.id, open === true);
    });
    socket.on('disconnect', () => setRemote(roomId, socket.id, false));
  });

  return {
    changed: (roomId, entity) => void io.to(roomId).emit('data:changed', { entity }),
    changedEverywhere: (entity) => void io.emit('data:changed', { entity }),
    live: (roomId, snapshot) => void io.to(roomId).emit('live:state', snapshot),
    reaction: (roomId, reaction) => void io.to(roomId).emit('reaction', reaction),
    closeRoom: (roomId) => {
      remotes.delete(roomId);
      io.in(roomId).disconnectSockets(true);
    },
    close: async () => {
      await io.close();
    },
  };
}
