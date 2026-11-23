import { randomUUID } from 'node:crypto';
import { routes } from '@playgiving/shared';
import { asc, eq, inArray, max } from 'drizzle-orm';
import { toPlayer, toTeam } from '../db/mappers.ts';
import { players, teams } from '../db/schema.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError, notFound } from '../http-error.ts';
import { applyOrder } from '../order.ts';

export function registerTeamRoutes({ db, handle, realtime }: Deps): void {
  const listTeams = () => db.select().from(teams).orderBy(asc(teams.sortOrder), asc(teams.createdAt)).all();
  const listPlayers = () => db.select().from(players).orderBy(asc(players.createdAt), asc(players.name)).all();

  handle(routes.listTeams, () => listTeams().map(toTeam));

  handle(routes.createTeam, ({ body }) => {
    const top = db.select({ value: max(teams.sortOrder) }).from(teams).get()?.value ?? -1;
    const row = db
      .insert(teams)
      .values({ id: randomUUID(), name: body.name, color: body.color, emoji: body.emoji, sortOrder: top + 1 })
      .returning()
      .get();
    realtime.changed('teams');
    return toTeam(row);
  });

  handle(routes.updateTeam, ({ id, body }) => {
    const current = db.select().from(teams).where(eq(teams.id, id)).get();
    if (!current) throw notFound('Team');
    const changes = {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.color !== undefined && { color: body.color }),
      ...(body.emoji !== undefined && { emoji: body.emoji }),
    };
    if (Object.keys(changes).length === 0) return toTeam(current);
    const row = db.update(teams).set(changes).where(eq(teams.id, id)).returning().get();
    realtime.changed('teams');
    return toTeam(row);
  });

  handle(routes.deleteTeam, ({ id }) => {
    const deleted = db.delete(teams).where(eq(teams.id, id)).returning({ id: teams.id }).get();
    if (!deleted) throw notFound('Team');
    // Players fall back to "no team" and the team's results cascade away.
    realtime.changed('teams');
    realtime.changed('players');
    realtime.changed('results');
    return OK;
  });

  handle(routes.reorderTeams, ({ body }) => {
    const order = applyOrder(listTeams().map((t) => t.id), body.ids);
    db.transaction((tx) => {
      order.forEach((teamId, index) => tx.update(teams).set({ sortOrder: index }).where(eq(teams.id, teamId)).run());
    });
    realtime.changed('teams');
    return listTeams().map(toTeam);
  });

  handle(routes.assignTeams, ({ body }) => {
    const playerIds = [...new Set(body.assignments.map((a) => a.playerId))];
    const teamIds = [...new Set(body.assignments.flatMap((a) => (a.teamId ? [a.teamId] : [])))];
    const knownPlayers = playerIds.length ? db.select({ id: players.id }).from(players).where(inArray(players.id, playerIds)).all() : [];
    const knownTeams = teamIds.length ? db.select({ id: teams.id }).from(teams).where(inArray(teams.id, teamIds)).all() : [];
    if (knownPlayers.length !== playerIds.length) throw new HttpError(404, 'One of those players no longer exists.');
    if (knownTeams.length !== teamIds.length) throw new HttpError(404, 'One of those teams no longer exists.');

    db.transaction((tx) => {
      for (const { playerId, teamId } of body.assignments) {
        tx.update(players).set({ teamId }).where(eq(players.id, playerId)).run();
      }
    });
    realtime.changed('players');
    return listPlayers().map(toPlayer);
  });
}
