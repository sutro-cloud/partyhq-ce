import { describe, expect, it } from 'vitest';
import { GameId, TeamId } from './ids.ts';
import type { GameResult, Team } from './models.ts';
import { computeStandings, rankingForGame } from './scoring.ts';

const team = (id: string, sortOrder: number): Team => ({ id: TeamId.parse(id), name: id, color: '#ff4d4d', emoji: '🦃', sortOrder });
const teams = [team('red', 0), team('blue', 1), team('gold', 2), team('green', 3)];
const result = (game: string, teamId: string, rank: number): GameResult => ({ gameId: GameId.parse(game), teamId: TeamId.parse(teamId), rank });

describe('computeStandings', () => {
  it('sums points by rank across games and shares places on ties', () => {
    const standings = computeStandings(
      teams,
      [result('g1', 'red', 1), result('g1', 'blue', 2), result('g1', 'gold', 3), result('g2', 'blue', 1), result('g2', 'gold', 1), result('g2', 'red', 4)],
      [10, 6, 3, 1],
    );
    expect(standings.map((s) => [s.team.id, s.points, s.place])).toEqual([
      ['blue', 16, 1],
      ['gold', 13, 2],
      ['red', 11, 3],
      ['green', 0, 4],
    ]);
  });

  it('gives zero points past the end of the table and ignores deleted teams', () => {
    const standings = computeStandings(teams.slice(0, 1), [result('g1', 'red', 9), result('g1', 'ghost', 1)], [10, 6]);
    expect(standings).toHaveLength(1);
    expect(standings[0]?.points).toBe(0);
  });

  it('ties at the top share first place', () => {
    const standings = computeStandings(teams.slice(0, 3), [result('g1', 'red', 1), result('g1', 'blue', 1)], [5]);
    expect(standings.map((s) => s.place)).toEqual([1, 1, 3]);
  });
});

describe('rankingForGame', () => {
  it('lists one game in rank order with points', () => {
    const ranking = rankingForGame(GameId.parse('g1'), teams, [result('g1', 'gold', 2), result('g1', 'red', 1), result('g2', 'blue', 1)], [10, 6]);
    expect(ranking.map((r) => [r.team.id, r.rank, r.points])).toEqual([
      ['red', 1, 10],
      ['gold', 2, 6],
    ]);
  });
});
