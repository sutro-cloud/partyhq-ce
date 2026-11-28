import { z } from 'zod';
import type { GameId, PlayerId, TeamId } from './ids.ts';

/** The most players a team can have. With MAX_PLAYERS, it bounds every lineup, screen, and test the app has to handle. */
export const MAX_TEAM_SIZE = 10;
/** The most players a room can have, host included. */
export const MAX_PLAYERS = 50;
/** The most games a room can have. */
export const MAX_GAMES = 40;

/** How many players each team sends to a game: a number, or the whole team. */
export const PlayersPerTeam = z.union([z.number().int().min(1).max(MAX_TEAM_SIZE), z.literal('all')]);
export type PlayersPerTeam = z.infer<typeof PlayersPerTeam>;

type DealRoster = { teamId: TeamId; playerIds: readonly PlayerId[] };

/**
 * New lineups for games, dealt at random from each team: as many players as each game asks for, the whole team for
 * `all`. Players who have played the fewest games go first, counting the lineups already `played` and each game dealt
 * before, so turns spread around the room. A lineup of every player on a team is `null`, as the host's "everyone".
 */
export function dealLineups({
  games,
  rosters,
  played = [],
  random = Math.random,
}: {
  /** In play order. */
  games: readonly { id: GameId; playersPerTeam: PlayersPerTeam }[];
  rosters: readonly DealRoster[];
  /** The lineups of games already played, to spread turns from. */
  played?: readonly (readonly PlayerId[])[];
  random?: () => number;
}): Map<GameId, PlayerId[] | null> {
  const turns = new Map<PlayerId, number>();
  const count = (id: PlayerId) => turns.get(id) ?? 0;
  for (const lineup of played) for (const id of lineup) turns.set(id, count(id) + 1);

  const dealt = new Map<GameId, PlayerId[] | null>();
  for (const game of games) {
    const lineup: PlayerId[] = [];
    let everyone = true;
    for (const { playerIds } of rosters) {
      const wanted = game.playersPerTeam === 'all' ? playerIds.length : Math.min(game.playersPerTeam, playerIds.length);
      if (wanted < playerIds.length) everyone = false;
      const order = playerIds.map((id) => ({ id, turns: count(id), tie: random() })).sort((a, b) => a.turns - b.turns || a.tie - b.tie);
      for (const { id } of order.slice(0, wanted)) {
        lineup.push(id);
        turns.set(id, count(id) + 1);
      }
    }
    dealt.set(game.id, everyone ? null : lineup);
  }
  return dealt;
}
