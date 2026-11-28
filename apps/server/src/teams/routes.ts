import { randomUUID } from 'node:crypto';
import { routes, msg } from '@playgiving/shared';
import { and, asc, eq, inArray, max } from 'drizzle-orm';
import { toPlayer, toTeam } from '../db/mappers.ts';
import { players, teams } from '@playgiving/db';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { requireTeamRoom } from '../players/limits.ts';
import { applyOrder } from '../order.ts';

export function registerTeamRoutes({ db, handle, realtime }: Deps): void {
  const listTeams = (roomId: string) => db.select().from(teams).where(eq(teams.roomId, roomId)).orderBy(asc(teams.sortOrder), asc(teams.createdAt)).all();
  const listPlayers = (roomId: string) => db.select().from(players).where(eq(players.roomId, roomId)).orderBy(asc(players.createdAt), asc(players.name)).all();

  handle(routes.listTeams, ({ roomId }) => listTeams(roomId).map(toTeam));

  handle(routes.createTeam, ({ body, roomId }) => {
    const top =
      db
        .select({ value: max(teams.sortOrder) })
        .from(teams)
        .where(eq(teams.roomId, roomId))
        .get()?.value ?? -1;
    const row = db
      .insert(teams)
      .values({ id: randomUUID(), roomId, name: body.name, color: body.color, emoji: body.emoji, sortOrder: top + 1 })
      .returning()
      .get();
    realtime.changed(roomId, 'teams');
    return toTeam(row);
  });

  handle(routes.updateTeam, ({ id, body, roomId }) => {
    const current = db.select().from(teams).where(eq(teams.id, id)).get();
    if (!current) throw new HttpError(404, msg('teamNotFound'));
    const changes = {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.color !== undefined && { color: body.color }),
      ...(body.emoji !== undefined && { emoji: body.emoji }),
    };
    if (Object.keys(changes).length === 0) return toTeam(current);
    const row = db.update(teams).set(changes).where(eq(teams.id, id)).returning().get();
    realtime.changed(roomId, 'teams');
    return toTeam(row);
  });

  handle(routes.deleteTeam, ({ id, roomId }) => {
    const deleted = db.delete(teams).where(eq(teams.id, id)).returning({ id: teams.id }).get();
    if (!deleted) throw new HttpError(404, msg('teamNotFound'));
    // Players fall back to "no team" and the team's results cascade away.
    realtime.changed(roomId, 'teams');
    realtime.changed(roomId, 'players');
    realtime.changed(roomId, 'results');
    return OK;
  });

  handle(routes.reorderTeams, ({ body, roomId }) => {
    const order = applyOrder(
      listTeams(roomId).map((t) => t.id),
      body.ids,
    );
    db.transaction((tx) => {
      order.forEach((teamId, index) => tx.update(teams).set({ sortOrder: index }).where(eq(teams.id, teamId)).run());
    });
    realtime.changed(roomId, 'teams');
    return listTeams(roomId).map(toTeam);
  });

  handle(routes.assignTeams, ({ body, roomId }) => {
    const playerIds = [...new Set(body.assignments.map((a) => a.playerId))];
    const teamIds = [...new Set(body.assignments.flatMap((a) => (a.teamId ? [a.teamId] : [])))];
    const knownPlayers = playerIds.length
      ? db
          .select({ id: players.id })
          .from(players)
          .where(and(eq(players.roomId, roomId), inArray(players.id, playerIds)))
          .all()
      : [];
    const knownTeams = teamIds.length
      ? db
          .select({ id: teams.id })
          .from(teams)
          .where(and(eq(teams.roomId, roomId), inArray(teams.id, teamIds)))
          .all()
      : [];
    if (knownPlayers.length !== playerIds.length) throw new HttpError(404, msg('playersGone'));
    if (knownTeams.length !== teamIds.length) throw new HttpError(404, msg('teamsGone'));
    requireTeamRoom(db, roomId, body.assignments);

    db.transaction((tx) => {
      for (const { playerId, teamId } of body.assignments) {
        tx.update(players).set({ teamId }).where(eq(players.id, playerId)).run();
      }
    });
    realtime.changed(roomId, 'players');
    return listPlayers(roomId).map(toPlayer);
  });
}
