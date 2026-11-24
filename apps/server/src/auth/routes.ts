import { routes } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { toPlayer } from '../db/mappers.ts';
import { consumeLaunchToken, hashPin, players, roomByName, verifyPin } from '@playgiving/db';
import type { FastifyReply } from 'fastify';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { createSession, endSession, SESSION_COOKIE, SESSION_TTL_MS } from './sessions.ts';

// Compared against when the username is unknown so a miss costs the same time as a wrong PIN.
const decoyHash = hashPin('000000');

export function registerAuthRoutes({ config, db, handle }: Deps): void {
  const signIn = (reply: FastifyReply, playerId: string) =>
    reply.setCookie(SESSION_COOKIE, createSession(db, playerId), {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookies,
      maxAge: SESSION_TTL_MS / 1000,
    });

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

      signIn(reply, row.id);
      return { player: toPlayer(row) };
    },
    { rateLimit: { max: 10, timeWindow: '1 minute' } },
  );

  handle(
    routes.launch,
    ({ body, reply }) => {
      const playerId = consumeLaunchToken(db, body.token);
      const row = playerId ? db.select().from(players).where(eq(players.id, playerId)).get() : undefined;
      if (!row) throw new HttpError(401, 'That link has expired. Open the room again from the admin site.');
      signIn(reply, row.id);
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
