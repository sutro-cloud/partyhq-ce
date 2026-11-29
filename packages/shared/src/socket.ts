import type { LiveSnapshot } from './live.ts';
import type { Reaction } from './reactions.ts';

/** Which cached collection a client should refetch. The server never pushes entity payloads. */
export type DataEntity =
  'players' | 'teams' | 'games' | 'results' | 'tiebreaks' | 'settings' | 'translations' | 'avatarStyle' | 'theme' | 'superCelebrations' | 'gallery';

export interface ServerToClientEvents {
  'live:state': (snapshot: LiveSnapshot) => void;
  'data:changed': (change: { entity: DataEntity }) => void;
  reaction: (reaction: Reaction) => void;
  /** Whether the host has the remote open somewhere, so the TV can stop saying it is waiting for them. */
  'host:presence': (hostHere: boolean) => void;
}

export interface ClientToServerEvents {
  /** Clock sync: the ack carries the server's Date.now() so clients can offset their timers. */
  'time:ping': (ack: (serverNow: number) => void) => void;
  /** The remote page opened (true) or closed (false). Only a host's counts. */
  'remote:presence': (open: boolean) => void;
}
