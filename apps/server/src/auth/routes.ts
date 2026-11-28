import { routes, msg } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { toPlayer } from '../db/mappers.ts';
import { consumeLaunchToken, hashPin, players, roomByName, roomNameById, verifyPin } from '@playgiving/db';
import type { FastifyReply } from 'fastify';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { readSettings } from '../settings/store.ts';
import { createSession, endOtherSessions, endSession, SESSION_COOKIE, SESSION_TTL_MS } from './sessions.ts';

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
      if (!row || !valid) throw new HttpError(401, msg('wrongLogin'));

      signIn(reply, row.id);
      return { player: toPlayer(row) };
    },
    { rateLimit: { max: 10, timeWindow: '1 minute' } },
  );

  handle(
    routes.loginChoices,
    ({ query }) => {
      const room = roomByName(db, query.room);
      if (!room) return { players: null, language: null };
      const { pickNameAtLogin, language } = readSettings(db, room.id);
      // The language would tell whether a room exists, so only a room that already lists its names shares it.
      if (!pickNameAtLogin) return { players: null, language: null };
      const rows = db.select({ username: players.username, name: players.name }).from(players).where(eq(players.roomId, room.id)).all();
      // In natural order, the way people read a list of names: "Table 2" before "Table 10".
      const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
      return { players: rows.sort((a, b) => byName.compare(a.name, b.name) || byName.compare(a.username, b.username)), language };
    },
    { rateLimit: { max: 30, timeWindow: '1 minute' } },
  );

  handle(
    routes.launch,
    ({ body, reply }) => {
      const playerId = consumeLaunchToken(db, body.token);
      const row = playerId ? db.select().from(players).where(eq(players.id, playerId)).get() : undefined;
      if (!row) throw new HttpError(401, msg('linkExpired'));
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

  handle(
    routes.changePin,
    async ({ body, user, req }) => {
      const row = db.select({ pinHash: players.pinHash }).from(players).where(eq(players.id, user.id)).get();
      if (!row || !(await verifyPin(body.currentPin, row.pinHash))) throw new HttpError(403, msg('wrongCurrentPin'));
      db.update(players)
        .set({ pinHash: await hashPin(body.newPin) })
        .where(eq(players.id, user.id))
        .run();
      // Anyone who knew the old PIN and logged in elsewhere is out; this phone stays in.
      endOtherSessions(db, user.id, req.cookies[SESSION_COOKIE]!);
      return OK;
    },
    { rateLimit: { max: 10, timeWindow: '1 minute' } },
  );

  handle(routes.me, ({ user }) => ({ player: user }));
  handle(routes.setMyLanguage, ({ user, body }) => {
    const row = db.update(players).set({ language: body.language }).where(eq(players.id, user.id)).returning().get()!;
    return { player: toPlayer(row) };
  });
  handle(routes.getRoom, ({ roomId }) => {
    const name = roomNameById(db, roomId);
    if (!name) throw new HttpError(404, msg('roomGone'));
    return { name };
  });
}
