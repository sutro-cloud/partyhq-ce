import { randomUUID } from 'node:crypto';
import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { readSettings } from '../settings/store.ts';

/** Reactions go straight to every screen. A per-player cooldown, set by the host, keeps one excited cousin from flooding the TV. */
export function registerReactionRoutes({ db, handle, realtime }: Deps, now: () => number = Date.now): void {
  const lastAt = new Map<string, number>();

  handle(routes.react, ({ user, body, roomId }) => {
    const at = now();
    const waitMs = (lastAt.get(user.id) ?? -Infinity) + readSettings(db, roomId).reactionCooldownSec * 1000 - at;
    if (waitMs > 0) throw new HttpError(429, `Easy there! You can react again in ${Math.ceil(waitMs / 1000)}s.`);
    lastAt.set(user.id, at);
    realtime.reaction(roomId, { id: randomUUID(), playerId: user.id, kind: body.kind, text: body.text || null, at });
    return OK;
  });
}
