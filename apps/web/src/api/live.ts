import { LiveSnapshot, Reaction, routes, type ClientToServerEvents, type LiveState, type ServerToClientEvents } from '@playgiving/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import { call } from './client.ts';
import { entityQueries, invalidateEntity, queryClient } from './queries.ts';

type LiveStore = {
  state: LiveState | null;
  /** Add to Date.now() to get the server's clock. */
  offsetMs: number;
  connected: boolean;
  /** Whether the host has the remote open somewhere. */
  hostHere: boolean;
};

const CLOCK_SYNC_MS = 30_000;

let store: LiveStore = { state: null, offsetMs: 0, connected: false, hostHere: false };
let clockSynced = false;
let hasConnected = false;
let latestSnapshotAt = -Infinity;
const listeners = new Set<() => void>();

function patch(next: Partial<LiveStore>): void {
  store = { ...store, ...next };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const serverNow = (): number => Date.now() + store.offsetMs;

/** Takes a snapshot from the socket or from an HTTP reply; whichever the server stamped later wins. */
export function applySnapshot(raw: unknown): void {
  const parsed = LiveSnapshot.safeParse(raw);
  if (!parsed.success) {
    console.error('Ignoring a live snapshot that does not match the contract', parsed.error.issues);
    return;
  }
  const { state, serverNow: at } = parsed.data;
  if (at < latestSnapshotAt) return;
  latestSnapshotAt = at;
  // A snapshot is a rough clock reading; it holds until the first ping measures the round trip.
  patch(clockSynced ? { state } : { state, offsetMs: at - Date.now() });
}

const reactionListeners = new Set<(reaction: Reaction) => void>();

/** Reactions are fire-and-forget events, so screens subscribe instead of reading a store. */
export function onReaction(listener: (reaction: Reaction) => void): () => void {
  reactionListeners.add(listener);
  return () => reactionListeners.delete(listener);
}

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
let syncTimer: ReturnType<typeof setInterval> | undefined;

function syncClock(): void {
  const t0 = Date.now();
  socket?.emit('time:ping', (at) => {
    const t1 = Date.now();
    clockSynced = true;
    patch({ offsetMs: at - (t0 + t1) / 2 });
  });
}

/** Opens the socket for the logged-in session. The server rejects anonymous handshakes, so call this only after login. */
export function connectLive(): void {
  if (socket) return;
  socket = io({ withCredentials: true });
  socket.on('connect', () => {
    patch({ connected: true });
    syncClock();
    // The server forgets a dropped connection, so an open remote says so again.
    if (openRemotes > 0) socket?.emit('remote:presence', true);
    call(routes.getLive).then(applySnapshot, () => {});
    // Changes announced while the socket was down never arrive, so a reconnect refetches everything.
    if (hasConnected) {
      for (const query of Object.values(entityQueries)) void queryClient.invalidateQueries({ queryKey: query.queryKey });
    }
    hasConnected = true;
  });
  socket.on('disconnect', () => patch({ connected: false }));
  socket.on('live:state', applySnapshot);
  socket.on('data:changed', ({ entity }) => invalidateEntity(entity));
  socket.on('host:presence', (hostHere) => patch({ hostHere: hostHere === true }));
  socket.on('reaction', (raw) => {
    const parsed = Reaction.safeParse(raw);
    if (parsed.success) reactionListeners.forEach((listener) => listener(parsed.data));
  });
  syncTimer = setInterval(syncClock, CLOCK_SYNC_MS);
}

export function disconnectLive(): void {
  clearInterval(syncTimer);
  socket?.disconnect();
  socket = null;
  clockSynced = false;
  hasConnected = false;
  latestSnapshotAt = -Infinity;
  patch({ state: null, connected: false, hostHere: false });
}

let openRemotes = 0;

/** Tells every screen the host is here (on the remote or any host page), for as long as the caller is mounted. */
export function useRemotePresence(): void {
  useEffect(() => {
    if (openRemotes++ === 0) socket?.emit('remote:presence', true);
    return () => {
      if (--openRemotes === 0) socket?.emit('remote:presence', false);
    };
  }, []);
}

export function useLive(): LiveStore {
  return useSyncExternalStore(subscribe, () => store);
}

export function useServerNow(intervalMs = 250): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
