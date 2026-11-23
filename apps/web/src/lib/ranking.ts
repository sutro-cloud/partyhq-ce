import type { TeamId } from '@playgiving/shared';

/** One team in finishing order. `tied` means it shares the place of the team before it. */
export type Placement = { teamId: TeamId; tied: boolean };

/** Standard competition ranking: a two-way tie for 2nd is followed by 4th. */
export function toRanks(order: readonly Placement[]): { teamId: TeamId; rank: number }[] {
  let rank = 0;
  return order.map((placement, i) => {
    if (i === 0 || !placement.tied) rank = i + 1;
    return { teamId: placement.teamId, rank };
  });
}

export function fromRanks(ranking: readonly { teamId: TeamId; rank: number }[]): Placement[] {
  const sorted = [...ranking].sort((a, b) => a.rank - b.rank);
  return sorted.map((row, i) => ({ teamId: row.teamId, tied: i > 0 && sorted[i - 1]!.rank === row.rank }));
}

/** Random, balanced teams: sizes differ by at most one. */
export function dealEvenly<P, T>(players: readonly P[], teams: readonly T[], random: () => number = Math.random): { player: P; team: T }[] {
  const deck = [...players];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  const offset = Math.floor(random() * Math.max(1, teams.length));
  return teams.length === 0 ? [] : deck.map((player, i) => ({ player, team: teams[(i + offset) % teams.length]! }));
}
