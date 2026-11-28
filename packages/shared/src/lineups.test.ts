import { describe, expect, it } from 'vitest';
import { GameId, PlayerId, TeamId } from './ids.ts';
import { dealLineups } from './lineups.ts';

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => PlayerId.parse(`${prefix}${i + 1}`));
const red = { teamId: TeamId.parse('red'), playerIds: ids('r', 4) };
const blue = { teamId: TeamId.parse('blue'), playerIds: ids('b', 3) };
const game = (id: string, playersPerTeam: number | 'all') => ({ id: GameId.parse(id), playersPerTeam });

describe('dealLineups', () => {
  it('sends as many players from each team as the game asks, and the whole team for all', () => {
    const dealt = dealLineups({ games: [game('relay', 2), game('feast', 'all'), game('big', 9)], rosters: [red, blue] });
    const relay = dealt.get(GameId.parse('relay'))!;
    expect(relay.filter((id) => id.startsWith('r'))).toHaveLength(2);
    expect(relay.filter((id) => id.startsWith('b'))).toHaveLength(2);
    // Everyone on every team is the host's "everyone".
    expect(dealt.get(GameId.parse('feast'))).toBeNull();
    expect(dealt.get(GameId.parse('big'))).toBeNull();
  });

  it('spreads turns: nobody plays twice before everyone on their team has played once', () => {
    const games = ['a', 'b', 'c', 'd'].map((id) => game(id, 1));
    const dealt = dealLineups({ games, rosters: [red], random: () => 0.5 });
    expect(new Set(games.map((g) => dealt.get(g.id)![0]))).toEqual(new Set(red.playerIds));
  });

  it('puts players who already played behind those who have not', () => {
    const dealt = dealLineups({ games: [game('next', 2)], rosters: [red], played: [[red.playerIds[0]!, red.playerIds[1]!]] });
    expect(dealt.get(GameId.parse('next'))!.sort()).toEqual([red.playerIds[2], red.playerIds[3]].sort());
  });
});
