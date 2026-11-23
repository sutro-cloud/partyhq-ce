import type { GameId, TeamId } from './ids.ts';
import type { GameResult, Team } from './models.ts';

export function pointsForRank(rank: number, pointsByRank: readonly number[]): number {
  return pointsByRank[rank - 1] ?? 0;
}

export type Standing = {
  team: Team;
  points: number;
  /** 1-based, shared on ties (10, 8, 8, 5 → places 1, 2, 2, 4). */
  place: number;
  pointsByGame: Map<GameId, number>;
};

/** Totals are derived from ranks at read time, so editing the points table rescores every game. */
export function computeStandings(
  teams: readonly Team[],
  results: readonly GameResult[],
  pointsByRank: readonly number[],
): Standing[] {
  const byTeam = new Map<TeamId, Map<GameId, number>>(teams.map((t) => [t.id, new Map()]));
  for (const result of results) {
    byTeam.get(result.teamId)?.set(result.gameId, pointsForRank(result.rank, pointsByRank));
  }

  const rows = teams
    .map((team) => {
      const pointsByGame = byTeam.get(team.id) ?? new Map<GameId, number>();
      const points = [...pointsByGame.values()].reduce((sum, p) => sum + p, 0);
      return { team, points, pointsByGame };
    })
    .sort((a, b) => b.points - a.points || a.team.sortOrder - b.team.sortOrder);

  return rows.map((row) => ({ ...row, place: rows.findIndex((r) => r.points === row.points) + 1 }));
}

export type GameRanking = { team: Team; rank: number; points: number };

export function rankingForGame(
  gameId: GameId,
  teams: readonly Team[],
  results: readonly GameResult[],
  pointsByRank: readonly number[],
): GameRanking[] {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  return results
    .filter((r) => r.gameId === gameId)
    .flatMap((r) => {
      const team = teamById.get(r.teamId);
      return team ? [{ team, rank: r.rank, points: pointsForRank(r.rank, pointsByRank) }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.team.sortOrder - b.team.sortOrder);
}
