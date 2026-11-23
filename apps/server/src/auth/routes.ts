import { routes } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { toPlayer } from '../db/mappers.ts';
import { players } from '../db/schema.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { roomByName } from '../rooms/store.ts';
import { hashPin, verifyPin } from './password.ts';
import { createSession, endSession, SESSION_COOKIE, SESSION_TTL_MS } from './sessions.ts';

// Compared against when the username is unknown so a miss costs the same time as a wrong PIN.
const decoyHash = hashPin('000000');

export function registerAuthRoutes({ db, handle }: Deps): void {
  handle(
    routes.login,
    async ({ body, reply }) => {
      const room = roomByName(db, body.room);
      const row = room
        ? db
            .select()
            .from(players)
            .where(and(eq(players.roomId, room.id), eq(players.username, body.username)))
            .get()
        : undefined;
      const valid = await verifyPin(body.pin, row?.pinHash ?? (await decoyHash));
      // One message for every miss, so a guess cannot tell a wrong room from a wrong username.
      if (!row || !valid) throw new HttpError(401, 'Wrong room, username, or PIN.');

      reply.setCookie(SESSION_COOKIE, createSession(db, row.id), {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: SESSION_TTL_MS / 1000,
      });
      return { player: toPlayer(row) };
    },
    { rateLimit: { max: 10, timeWindow: '1 minute' } },
  );

  handle(routes.logout, ({ req, reply }) => {
    const token = req.cookies[SESSION_COOKIE];
    if (token) endSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return OK;
  });

  handle(routes.me, ({ user }) => ({ player: user }));
}
