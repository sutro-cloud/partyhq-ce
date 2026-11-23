import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, DataEntity, LiveSnapshot, Reaction, ServerToClientEvents } from '@playgiving/shared';
import fastifyCookie from '@fastify/cookie';
import { Server } from 'socket.io';
import { playerForSession, SESSION_COOKIE } from '../auth/sessions.ts';
import type { Db } from '../db/client.ts';

export type Realtime = {
  changed: (entity: DataEntity) => void;
  live: (snapshot: LiveSnapshot) => void;
  reaction: (reaction: Reaction) => void;
  close: () => Promise<void>;
};

export function createRealtime(httpServer: HttpServer, { db, currentLive }: { db: Db; currentLive: () => LiveSnapshot }): Realtime {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, { isHost: boolean }>(httpServer, { serveClient: false });

  io.use((socket, next) => {
    const cookies = fastifyCookie.parse(socket.handshake.headers.cookie ?? '');
    const player = playerForSession(db, cookies[SESSION_COOKIE]);
    if (!player) return next(new Error('Please log in first.'));
    socket.data.isHost = player.role === 'admin';
    next();
  });

  // The connections with the remote open. The TV is logged in as the host too, so being the host
  // is not enough: the remote page says when it opens and closes.
  const remotes = new Set<string>();
  const hostHere = () => remotes.size > 0;
  const setRemote = (socketId: string, open: boolean) => {
    const before = hostHere();
    if (open) remotes.add(socketId);
    else remotes.delete(socketId);
    if (hostHere() !== before) io.emit('host:presence', hostHere());
  };

  io.on('connection', (socket) => {
    socket.emit('live:state', currentLive());
    socket.emit('host:presence', hostHere());
    socket.on('time:ping', (ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });
    socket.on('remote:presence', (open) => {
      if (socket.data.isHost) setRemote(socket.id, open === true);
    });
    socket.on('disconnect', () => setRemote(socket.id, false));
  });

  return {
    changed: (entity) => void io.emit('data:changed', { entity }),
    live: (snapshot) => void io.emit('live:state', snapshot),
    reaction: (reaction) => void io.emit('reaction', reaction),
    close: async () => {
      await io.close();
    },
  };
}
