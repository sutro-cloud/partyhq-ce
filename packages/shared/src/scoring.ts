import type { GameId, TeamId } from './ids.ts';
import type { GameResult, Team, Tiebreak } from './models.ts';

export function pointsForRank(rank: number, pointsByRank: readonly number[]): number {
  return pointsByRank[rank - 1] ?? 0;
}

/** How a team got a place of its own among teams with the same points; null when nobody else has its points, or it still shares its place. */
export type TieSplit = 'tiebreak' | 'countback' | null;

export type Standing = {
  team: Team;
  points: number;
  /** 1-based. Teams level on points are split by a tiebreaker game, then by count-back; only a tie neither splits shares a place. */
  place: number;
  pointsByGame: Map<GameId, number>;
  decidedBy: TieSplit;
};

/** The latest saved tiebreaker played for exactly this tie: these teams, on these points. */
function settlingTiebreak(teamIds: readonly TeamId[], points: number, tiebreaks: readonly Tiebreak[]): Tiebreak | undefined {
  return tiebreaks
    .filter((t) => t.ranks !== null && t.points === points && teamIds.every((id) => t.ranks!.some((r) => r.teamId === id)))
    .sort((a, b) => b.createdAt - a.createdAt)[0];
}

/** Count-back: more 1st places ranks higher, then more 2nd places, and so on. */
function compareFinishes(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (b[i] ?? 0) - (a[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Totals are derived from ranks at read time, so editing the points table rescores every game. */
export function computeStandings(
  teams: readonly Team[],
  results: readonly GameResult[],
  pointsByRank: readonly number[],
  tiebreaks: readonly Tiebreak[] = [],
): Standing[] {
  const byTeam = new Map<TeamId, Map<GameId, number>>(teams.map((t) => [t.id, new Map()]));
  const finishes = new Map<TeamId, number[]>(teams.map((t) => [t.id, []]));
  for (const result of results) {
    byTeam.get(result.teamId)?.set(result.gameId, pointsForRank(result.rank, pointsByRank));
    const counts = finishes.get(result.teamId);
    if (counts) counts[result.rank - 1] = (counts[result.rank - 1] ?? 0) + 1;
  }

  const totals = teams.map((team) => {
    const pointsByGame = byTeam.get(team.id) ?? new Map<GameId, number>();
    return { team, points: [...pointsByGame.values()].reduce((sum, p) => sum + p, 0), pointsByGame, finishes: finishes.get(team.id) ?? [] };
  });
  const level = (points: number) => totals.filter((t) => t.points === points);
  const tiebreakRank = new Map<TeamId, number>();
  for (const points of new Set(totals.map((t) => t.points))) {
    const group = level(points);
    if (group.length < 2) continue;
    const settled = settlingTiebreak(
      group.map((t) => t.team.id),
      points,
      tiebreaks,
    );
    for (const r of settled?.ranks ?? []) if (group.some((t) => t.team.id === r.teamId)) tiebreakRank.set(r.teamId, r.rank);
  }

  const rankIn = (row: (typeof totals)[number]) => tiebreakRank.get(row.team.id) ?? 0;
  const tied = (a: (typeof totals)[number], b: (typeof totals)[number]) =>
    a.points === b.points && rankIn(a) === rankIn(b) && compareFinishes(a.finishes, b.finishes) === 0;
  const rows = [...totals].sort(
    (a, b) => b.points - a.points || rankIn(a) - rankIn(b) || compareFinishes(a.finishes, b.finishes) || a.team.sortOrder - b.team.sortOrder,
  );

  return rows.map((row) => {
    const sharing = rows.filter((other) => tied(other, row));
    const group = level(row.points);
    const rank = tiebreakRank.get(row.team.id);
    const byTiebreak = rank !== undefined && group.every((other) => other === row || rankIn(other) !== rank);
    return {
      team: row.team,
      points: row.points,
      pointsByGame: row.pointsByGame,
      place: rows.indexOf(sharing[0]!) + 1,
      decidedBy: group.length < 2 || sharing.length > 1 ? null : byTiebreak ? 'tiebreak' : 'countback',
    };
  });
}

/** Groups of teams level on points, best first: the ties a tiebreaker game could settle. */
export function pointTies(standings: readonly Standing[]): Standing[][] {
  const groups = new Map<number, Standing[]>();
  for (const standing of standings) groups.set(standing.points, [...(groups.get(standing.points) ?? []), standing]);
  return [...groups.values()].filter((group) => group.length > 1);
}

export type GameRanking = { team: Team; rank: number; points: number };

export function rankingForGame(gameId: GameId, teams: readonly Team[], results: readonly GameResult[], pointsByRank: readonly number[]): GameRanking[] {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  return results
    .filter((r) => r.gameId === gameId)
    .flatMap((r) => {
      const team = teamById.get(r.teamId);
      return team ? [{ team, rank: r.rank, points: pointsForRank(r.rank, pointsByRank) }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.team.sortOrder - b.team.sortOrder);
}

/** A tiebreaker's places, best first. It scores no points. */
export function tiebreakRanking(tiebreak: Tiebreak, teams: readonly Team[]): GameRanking[] {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  return (tiebreak.ranks ?? [])
    .flatMap((r) => {
      const team = teamById.get(r.teamId);
      return team ? [{ team, rank: r.rank, points: 0 }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.team.sortOrder - b.team.sortOrder);
}

/**
 * Places as the host picked them (a team per place, two teams on one place for a tie) turned into the places that
 * score: standard competition ranking, so two teams tied for 1st are followed by 3rd. A team with no place is left out.
 */
export function competitionRanks(picked: ReadonlyMap<TeamId, number>): Map<TeamId, number> {
  const places = [...picked.values()];
  return new Map([...picked].map(([teamId, place]) => [teamId, 1 + places.filter((other) => other < place).length]));
}
