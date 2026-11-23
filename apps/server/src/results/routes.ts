import { GameId, TeamId, routes, type GameResult } from '@playgiving/shared';
import { asc, eq, inArray } from 'drizzle-orm';
import { games, results, teams } from '../db/schema.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError, notFound } from '../http-error.ts';

export function registerResultRoutes({ db, handle, realtime }: Deps): void {
  const toResult = (row: typeof results.$inferSelect): GameResult => ({
    gameId: GameId.parse(row.gameId),
    teamId: TeamId.parse(row.teamId),
    rank: row.rank,
  });
  const forGame = (gameId: GameId) => db.select().from(results).where(eq(results.gameId, gameId)).orderBy(asc(results.rank)).all().map(toResult);
  const requireGame = (gameId: GameId) => {
    if (!db.select({ id: games.id }).from(games).where(eq(games.id, gameId)).get()) throw notFound('Game');
  };

  handle(routes.listResults, () => db.select().from(results).orderBy(asc(results.gameId), asc(results.rank)).all().map(toResult));

  handle(routes.submitResults, ({ id, body }) => {
    requireGame(id);
    const teamIds = body.ranks.map((r) => r.teamId);
    if (new Set(teamIds).size !== teamIds.length) throw new HttpError(400, 'Each team can appear only once.');
    const known = db.select({ id: teams.id }).from(teams).where(inArray(teams.id, teamIds)).all();
    if (known.length !== teamIds.length) throw new HttpError(404, 'One of those teams no longer exists.');

    db.transaction((tx) => {
      tx.delete(results).where(eq(results.gameId, id)).run();
      tx.insert(results).values(body.ranks.map(({ teamId, rank }) => ({ gameId: id, teamId, rank }))).run();
      tx.update(games).set({ completed: true }).where(eq(games.id, id)).run();
    });
    realtime.changed('results');
    realtime.changed('games');
    return forGame(id);
  });

  handle(routes.clearResults, ({ id }) => {
    requireGame(id);
    db.transaction((tx) => {
      tx.delete(results).where(eq(results.gameId, id)).run();
      tx.update(games).set({ completed: false }).where(eq(games.id, id)).run();
    });
    realtime.changed('results');
    realtime.changed('games');
    return OK;
  });

  handle(routes.clearAllResults, () => {
    db.transaction((tx) => {
      tx.delete(results).run();
      tx.update(games).set({ completed: false }).run();
    });
    realtime.changed('results');
    realtime.changed('games');
    return OK;
  });
}
