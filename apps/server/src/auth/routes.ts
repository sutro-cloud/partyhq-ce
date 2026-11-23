import { routes } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import { toPlayer } from '../db/mappers.ts';
import { players } from '../db/schema.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { hashPin, verifyPin } from './password.ts';
import { createSession, endSession, SESSION_COOKIE, SESSION_TTL_MS } from './sessions.ts';

// Compared against when the username is unknown so a miss costs the same time as a wrong PIN.
const decoyHash = hashPin('000000');

export function registerAuthRoutes({ db, handle }: Deps): void {
  handle(
    routes.login,
    async ({ body, reply }) => {
      const row = db.select().from(players).where(eq(players.username, body.username)).get();
      const valid = await verifyPin(body.pin, row?.pinHash ?? (await decoyHash));
      if (!row || !valid) throw new HttpError(401, 'Wrong username or PIN.');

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
