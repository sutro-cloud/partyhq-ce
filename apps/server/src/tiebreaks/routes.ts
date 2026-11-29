import { randomUUID } from 'node:crypto';
import { computeStandings, GameId, PlayerId, TeamId, TiebreakId, routes, type Tiebreak, msg } from '@playgiving/shared';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { games, players, results, teams, tiebreaks } from '@playgiving/db';
import { toTeam } from '../db/mappers.ts';
import type { Deps } from '../deps.ts';
import { HttpError } from '../http-error.ts';
import { readSettings } from '../settings/store.ts';

export function toTiebreak(row: typeof tiebreaks.$inferSelect): Tiebreak {
  return {
    id: TiebreakId.parse(row.id),
    gameId: row.gameId === null ? null : GameId.parse(row.gameId),
    teamIds: row.teamIds.map((id) => TeamId.parse(id)),
    points: row.points,
    participants: row.participants.map((id) => PlayerId.parse(id)),
    ranks: row.ranks && row.ranks.map((r) => ({ teamId: TeamId.parse(r.teamId), rank: r.rank })),
    createdAt: row.createdAt,
  };
}

export function registerTiebreakRoutes({ db, handle, live, realtime }: Deps): void {
  handle(routes.listTiebreaks, ({ roomId }) =>
    db.select().from(tiebreaks).where(eq(tiebreaks.roomId, roomId)).orderBy(asc(tiebreaks.createdAt)).all().map(toTiebreak),
  );

  handle(routes.startTiebreak, ({ body, roomId }) => {
    const game = db
      .select({ id: games.id })
      .from(games)
      .where(and(eq(games.id, body.gameId), eq(games.roomId, roomId)))
      .get();
    if (!game) throw new HttpError(404, msg('gameNotFound'));

    const teamIds = [...new Set(body.teamIds)];
    const roomTeams = db.select().from(teams).where(eq(teams.roomId, roomId)).all();
    const roomResults = db.select({ results }).from(results).innerJoin(games, eq(games.id, results.gameId)).where(eq(games.roomId, roomId)).all();
    const standings = computeStandings(
      roomTeams.map(toTeam),
      roomResults.map(({ results: r }) => ({ gameId: GameId.parse(r.gameId), teamId: TeamId.parse(r.teamId), rank: r.rank })),
      readSettings(db, roomId).pointsByRank,
    );
    const tied = teamIds.map((id) => standings.find((s) => s.team.id === id));
    if (tied.some((s) => !s)) throw new HttpError(404, msg('teamsGone'));
    const points = tied[0]!.points;
    if (teamIds.length < 2 || tied.some((s) => s!.points !== points)) throw new HttpError(409, msg('teamsNotLevel'));

    const participants = [...new Set(body.participants)];
    const picked = db
      .select({ id: players.id, teamId: players.teamId })
      .from(players)
      .where(and(eq(players.roomId, roomId), inArray(players.id, participants)))
      .all();
    if (picked.length !== participants.length || picked.some((p) => !p.teamId || !teamIds.includes(TeamId.parse(p.teamId)))) {
      throw new HttpError(400, msg('pickPlayersFromTiedTeams'));
    }
    if (teamIds.some((id) => !picked.some((p) => p.teamId === id))) throw new HttpError(400, msg('pickFromEachTiedTeam'));

    const id = randomUUID();
    db.transaction((tx) => {
      // A tiebreaker set up and never played is dropped once the host sets up another.
      tx.delete(tiebreaks)
        .where(and(eq(tiebreaks.roomId, roomId), isNull(tiebreaks.ranks)))
        .run();
      tx.insert(tiebreaks).values({ id, roomId, gameId: game.id, teamIds, points, participants, ranks: null }).run();
    });
    // Screens learn about the tiebreaker before the TV switches to it, so its lineup is there when the overview arrives.
    realtime.changed(roomId, 'tiebreaks');
    const show = live.of(roomId);
    const result = show.command({ type: 'overview', gameId: GameId.parse(game.id), tiebreak: TiebreakId.parse(id) });
    if (!result.ok) {
      db.delete(tiebreaks).where(eq(tiebreaks.id, id)).run();
      realtime.changed(roomId, 'tiebreaks');
      throw new HttpError(409, result.error);
    }
    return show.snapshot();
  });

  handle(routes.submitTiebreakResults, ({ id, body, roomId }) => {
    const row = db
      .select()
      .from(tiebreaks)
      .where(and(eq(tiebreaks.id, id), eq(tiebreaks.roomId, roomId)))
      .get();
    if (!row) throw new HttpError(404, msg('tiebreakNotFound'));
    const ranked = body.ranks.map((r) => r.teamId);
    if (new Set(ranked).size !== ranked.length) throw new HttpError(400, msg('teamsOnce'));
    const existing = new Set(
      db
        .select({ id: teams.id })
        .from(teams)
        .where(and(eq(teams.roomId, roomId), inArray(teams.id, row.teamIds)))
        .all()
        .map((t) => t.id),
    );
    const owed = row.teamIds.filter((teamId) => existing.has(teamId));
    if (ranked.length !== owed.length || ranked.some((teamId) => !owed.includes(teamId))) throw new HttpError(400, msg('rankEveryTiedTeam'));

    const saved = db.update(tiebreaks).set({ ranks: body.ranks }).where(eq(tiebreaks.id, id)).returning().get()!;
    realtime.changed(roomId, 'tiebreaks');
    return toTiebreak(saved);
  });
}
