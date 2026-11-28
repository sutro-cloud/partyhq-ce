import { GameId, TeamId, routes, type GameResult, msg } from '@playgiving/shared';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { games, results, teams, tiebreaks } from '@playgiving/db';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';

export function registerResultRoutes({ db, handle, realtime }: Deps): void {
  const toResult = (row: typeof results.$inferSelect): GameResult => ({
    gameId: GameId.parse(row.gameId),
    teamId: TeamId.parse(row.teamId),
    rank: row.rank,
  });
  const forGame = (gameId: GameId) => db.select().from(results).where(eq(results.gameId, gameId)).orderBy(asc(results.rank)).all().map(toResult);

  handle(routes.listResults, ({ roomId }) =>
    db
      .select({ results })
      .from(results)
      .innerJoin(games, eq(games.id, results.gameId))
      .where(eq(games.roomId, roomId))
      .orderBy(asc(results.gameId), asc(results.rank))
      .all()
      .map((row) => toResult(row.results)),
  );

  handle(routes.submitResults, ({ id, body, roomId }) => {
    const teamIds = body.ranks.map((r) => r.teamId);
    if (new Set(teamIds).size !== teamIds.length) throw new HttpError(400, msg('teamsOnce'));
    const known = db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.roomId, roomId), inArray(teams.id, teamIds)))
      .all();
    if (known.length !== teamIds.length) throw new HttpError(404, msg('teamsGone'));

    db.transaction((tx) => {
      tx.delete(results).where(eq(results.gameId, id)).run();
      tx.insert(results)
        .values(body.ranks.map(({ teamId, rank }) => ({ gameId: id, teamId, rank })))
        .run();
      tx.update(games).set({ completed: true }).where(eq(games.id, id)).run();
    });
    realtime.changed(roomId, 'results');
    realtime.changed(roomId, 'games');
    return forGame(id);
  });

  handle(routes.clearResults, ({ id, roomId }) => {
    db.transaction((tx) => {
      tx.delete(results).where(eq(results.gameId, id)).run();
      tx.update(games).set({ completed: false }).where(eq(games.id, id)).run();
    });
    realtime.changed(roomId, 'results');
    realtime.changed(roomId, 'games');
    return OK;
  });

  handle(routes.clearAllResults, ({ roomId }) => {
    const roomGames = db.select({ id: games.id }).from(games).where(eq(games.roomId, roomId));
    db.transaction((tx) => {
      tx.delete(results).where(inArray(results.gameId, roomGames)).run();
      tx.delete(tiebreaks).where(eq(tiebreaks.roomId, roomId)).run();
      tx.update(games).set({ completed: false }).where(eq(games.roomId, roomId)).run();
    });
    realtime.changed(roomId, 'results');
    realtime.changed(roomId, 'tiebreaks');
    realtime.changed(roomId, 'games');
    return OK;
  });
}
