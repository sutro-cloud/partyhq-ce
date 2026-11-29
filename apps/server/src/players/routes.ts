import { randomUUID } from 'node:crypto';
import { routes, type Player, msg } from '@playgiving/shared';
import { and, asc, eq, ne } from 'drizzle-orm';
import { endPlayerSessions } from '../auth/sessions.ts';
import { hashPin, type Db, players, teams } from '@playgiving/db';
import { toPlayer, type PlayerRow } from '../db/mappers.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HeadSheets } from '../avatar/heads.ts';
import { HttpError } from '../http-error.ts';
import { requireRoomForPlayer, requireTeamRoom } from './limits.ts';

function requirePlayer(db: Db, id: string): PlayerRow {
  const row = db.select().from(players).where(eq(players.id, id)).get();
  if (!row) throw new HttpError(404, msg('playerNotFound'));
  return row;
}

/** Players look after their own photo and avatar; the host looks after everyone's. */
function requireSelfOrHost(user: Player, id: string): void {
  if (user.role !== 'admin' && user.id !== id) throw new HttpError(403, msg('onlyOwnCharacter'));
}

function requireTeam(db: Db, roomId: string, id: string | null): void {
  if (id === null) return;
  const team = db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.id, id), eq(teams.roomId, roomId)))
    .get();
  if (!team) throw new HttpError(404, msg('teamNotFound'));
}

function requireFreeUsername(db: Db, roomId: string, username: string, exceptId?: string): void {
  const taken = db
    .select({ id: players.id })
    .from(players)
    .where(and(eq(players.roomId, roomId), eq(players.username, username)))
    .get();
  if (taken && taken.id !== exceptId) throw new HttpError(409, msg('usernameTaken', { username }));
}

/** A room's last host can't be demoted or deleted, so nobody can lock everyone out of running it. */
function requireAnotherHost(db: Db, current: PlayerRow, refusal: 'lastHostCantBeDemoted' | 'lastHostCantBeDeleted'): void {
  if (current.role !== 'admin') return;
  const others = db
    .select({ id: players.id })
    .from(players)
    .where(and(eq(players.roomId, current.roomId), eq(players.role, 'admin'), ne(players.id, current.id)))
    .get();
  if (!others) throw new HttpError(409, msg(refusal));
}

export function registerPlayerRoutes({ db, uploads, handle, realtime, avatars, superCelebrations }: Deps): void {
  handle(routes.listPlayers, ({ roomId }) =>
    db.select().from(players).where(eq(players.roomId, roomId)).orderBy(asc(players.createdAt), asc(players.name)).all().map(toPlayer),
  );

  handle(routes.createPlayer, async ({ body, roomId }) => {
    const pinHash = await hashPin(body.pin);
    requireFreeUsername(db, roomId, body.username);
    requireTeam(db, roomId, body.teamId);
    requireRoomForPlayer(db, roomId);
    requireTeamRoom(db, roomId, [{ playerId: null, teamId: body.teamId ?? null }]);
    const row = db
      .insert(players)
      .values({ id: randomUUID(), roomId, name: body.name, username: body.username, pinHash, role: body.role, teamId: body.teamId })
      .returning()
      .get();
    realtime.changed(roomId, 'players');
    return toPlayer(row);
  });

  handle(routes.updatePlayer, async ({ id, body, user, roomId }) => {
    const pinHash = body.pin === undefined ? undefined : await hashPin(body.pin);
    const current = requirePlayer(db, id);
    if (body.role === 'player') requireAnotherHost(db, current, 'lastHostCantBeDemoted');
    if (body.username) requireFreeUsername(db, roomId, body.username, current.id);
    if (body.teamId !== undefined) requireTeam(db, roomId, body.teamId);
    if (body.teamId !== undefined && body.teamId !== current.teamId) requireTeamRoom(db, roomId, [{ playerId: current.id, teamId: body.teamId }]);

    const changes = {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.username !== undefined && { username: body.username }),
      ...(body.role !== undefined && { role: body.role }),
      ...(body.teamId !== undefined && { teamId: body.teamId }),
      ...(pinHash !== undefined && { pinHash }),
    };
    if (Object.keys(changes).length === 0) return toPlayer(current);
    const row = db.update(players).set(changes).where(eq(players.id, id)).returning().get();
    if (body.pin && current.id !== user.id) endPlayerSessions(db, current.id);
    realtime.changed(roomId, 'players');
    return toPlayer(row);
  });

  handle(routes.deletePlayer, async ({ id, roomId }) => {
    const current = requirePlayer(db, id);
    requireAnotherHost(db, current, 'lastHostCantBeDeleted');
    const videos = superCelebrations.filesOf(id);
    db.delete(players).where(eq(players.id, id)).run();
    await Promise.all([
      uploads.remove(current.photoPath),
      uploads.remove(current.avatarPath),
      avatars.forgetReactions(current),
      ...videos.map((file) => uploads.remove(file)),
    ]);
    realtime.changed(roomId, 'players');
    realtime.changed(roomId, 'superCelebrations');
    return OK;
  });

  handle(routes.uploadPlayerPhoto, async ({ id, body, user, roomId }) => {
    requireSelfOrHost(user, id);
    const current = requirePlayer(db, id);
    const row = db.update(players).set({ photoPath: body.relPath }).where(eq(players.id, id)).returning().get();
    await uploads.remove(current.photoPath);
    if (!row.avatarPath) avatars.heads.warm(row.photoPath);
    realtime.changed(roomId, 'players');
    return toPlayer(row);
  });

  handle(routes.uploadPlayerAvatar, async ({ id, body, user, roomId }) => {
    requireSelfOrHost(user, id);
    const current = requirePlayer(db, id);
    const row = db
      .update(players)
      .set({ avatarPath: body.relPath, avatarJobStatus: 'idle', avatarJobError: null, reactionFaces: {} })
      .where(eq(players.id, id))
      .returning()
      .get();
    await Promise.all([uploads.remove(current.avatarPath), avatars.forgetReactions(current)]);
    avatars.heads.warm(row.avatarPath);
    realtime.changed(roomId, 'players');
    return toPlayer(row);
  });

  handle(routes.generatePlayerAvatar, ({ id, user, body }) => {
    requireSelfOrHost(user, id);
    return toPlayer(avatars.start(id, body?.instructions || undefined));
  });
  handle(routes.generatePlayerReactions, ({ id, user }) => {
    requireSelfOrHost(user, id);
    return toPlayer(avatars.startReactions(id));
  });
  handle(routes.headSheets, ({ body }) =>
    Promise.all(
      body.sources.map(async (url) => {
        const source = HeadSheets.sourceOf(url);
        return source ? avatars.heads.get(source).catch(() => null) : null;
      }),
    ),
  );
  handle(routes.getAvatarStyle, ({ roomId }) => ({ url: avatars.style.url(roomId) }));
  handle(routes.setAvatarStyle, async ({ body, roomId }) => {
    await avatars.useStyleOf(roomId, body.playerId);
    return { url: avatars.style.url(roomId) };
  });
}
