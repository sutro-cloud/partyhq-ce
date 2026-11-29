import { describe, expect, it } from 'vitest';
import { GameId, PlayerId, TeamId, TiebreakId } from './ids.ts';
import type { GameResult, Team, Tiebreak } from './models.ts';
import { competitionRanks, computeStandings, pointTies, rankingForGame } from './scoring.ts';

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

describe('breaking ties', () => {
  // Red and blue both end on 6 points: red with a 1st and a 3rd, blue with two 2nds.
  const level = [result('g1', 'red', 1), result('g1', 'blue', 2), result('g2', 'blue', 2), result('g2', 'red', 3)];
  const table = [6, 3, 0];
  const tiebreak = (ranks: [string, number][] | null, points = 6, createdAt = 1, teamIds = ['red', 'blue']): Tiebreak => ({
    id: TiebreakId.parse(`t${createdAt}`),
    gameId: GameId.parse('g1'),
    teamIds: teamIds.map((id) => TeamId.parse(id)),
    points,
    participants: [PlayerId.parse('ann')],
    ranks: ranks && ranks.map(([teamId, rank]) => ({ teamId: TeamId.parse(teamId), rank })),
    createdAt,
  });
  const order = (tiebreaks: Tiebreak[] = []) =>
    computeStandings(teams.slice(0, 2), level, table, tiebreaks).map((s) => [s.team.id, s.points, s.place, s.decidedBy]);

  it('splits teams level on points by count-back: more 1st places, then more 2nd places', () => {
    expect(order()).toEqual([
      ['red', 6, 1, 'countback'],
      ['blue', 6, 2, 'countback'],
    ]);
  });

  it('lets a saved tiebreaker game decide over count-back', () => {
    expect(
      order([
        tiebreak([
          ['blue', 1],
          ['red', 2],
        ]),
      ]),
    ).toEqual([
      ['blue', 6, 1, 'tiebreak'],
      ['red', 6, 2, 'tiebreak'],
    ]);
  });

  it('uses the latest tiebreaker for the tie, and ignores one not saved yet or played on other points', () => {
    expect(
      order([
        tiebreak(
          [
            ['blue', 1],
            ['red', 2],
          ],
          6,
          1,
        ),
        tiebreak(
          [
            ['red', 1],
            ['blue', 2],
          ],
          6,
          2,
        ),
      ])[0],
    ).toEqual(['red', 6, 1, 'tiebreak']);
    expect(order([tiebreak(null)])[0]).toEqual(['red', 6, 1, 'countback']);
    expect(
      order([
        tiebreak(
          [
            ['blue', 1],
            ['red', 2],
          ],
          4,
        ),
      ])[0],
    ).toEqual(['red', 6, 1, 'countback']);
  });

  it('falls back to count-back when the tiebreaker left them level too', () => {
    expect(
      order([
        tiebreak([
          ['blue', 1],
          ['red', 1],
        ]),
      ]),
    ).toEqual([
      ['red', 6, 1, 'countback'],
      ['blue', 6, 2, 'countback'],
    ]);
  });

  it('settles only a tie the tiebreaker covers in full', () => {
    // Gold joins the tie on 6 points with a 1st and a 3rd, like red; a tiebreaker between red and blue cannot place it.
    const three = [...level, result('g3', 'gold', 1), result('g4', 'gold', 3)];
    const standings = computeStandings(teams.slice(0, 3), three, table, [
      tiebreak([
        ['blue', 1],
        ['red', 2],
      ]),
    ]);
    expect(standings.map((s) => [s.team.id, s.place, s.decidedBy])).toEqual([
      ['red', 1, null],
      ['gold', 1, null],
      ['blue', 3, 'countback'],
    ]);
    // Played between all three, it still orders the two left level when the third moves on.
    const wide = tiebreak(
      [
        ['blue', 1],
        ['red', 2],
        ['gold', 3],
      ],
      6,
      1,
      ['red', 'blue', 'gold'],
    );
    const goldAhead = [...level, result('g3', 'gold', 1), result('g4', 'gold', 1)];
    expect(computeStandings(teams.slice(0, 3), goldAhead, table, [wide]).map((s) => [s.team.id, s.decidedBy])).toEqual([
      ['gold', null],
      ['blue', 'tiebreak'],
      ['red', 'tiebreak'],
    ]);
  });

  it('lists the groups of teams level on points', () => {
    const standings = computeStandings(teams, [result('g1', 'red', 1), result('g1', 'blue', 1)], [5]);
    expect(pointTies(standings).map((group) => group.map((s) => s.team.id))).toEqual([
      ['red', 'blue'],
      ['gold', 'green'],
    ]);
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

describe('competitionRanks', () => {
  const picks = (entries: [string, number][]) => competitionRanks(new Map(entries.map(([id, place]) => [TeamId.parse(id), place])));
  it('keeps distinct places, shares a place on a tie, and skips the places a tie takes', () => {
    expect([
      ...picks([
        ['red', 1],
        ['blue', 2],
        ['gold', 3],
      ]),
    ]).toEqual([
      ['red', 1],
      ['blue', 2],
      ['gold', 3],
    ]);
    expect([
      ...picks([
        ['red', 1],
        ['blue', 1],
        ['gold', 2],
      ]),
    ]).toEqual([
      ['red', 1],
      ['blue', 1],
      ['gold', 3],
    ]);
    expect([
      ...picks([
        ['red', 2],
        ['blue', 2],
        ['gold', 2],
      ]),
    ]).toEqual([
      ['red', 1],
      ['blue', 1],
      ['gold', 1],
    ]);
    expect([
      ...picks([
        ['red', 1],
        ['blue', 4],
        ['gold', 4],
        ['green', 2],
      ]),
    ]).toEqual([
      ['red', 1],
      ['blue', 3],
      ['gold', 3],
      ['green', 2],
    ]);
  });
});
