import { computeStandings, routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

const team = async (name: string) => (await t.call(routes.createTeam, { cookie, body: { name, color: '#ff4d4d' } })).body;
const player = async (name: string, teamId: string) =>
  (await t.call(routes.createPlayer, { cookie, body: { name, username: name.toLowerCase(), pin: '1234', role: 'player', teamId } })).body;
const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });

describe('tiebreakers', () => {
  it('plays a room game between the tied teams only, and settles the tie without scoring', async () => {
    const [a, b, c] = [await team('A'), await team('B'), await team('C')];
    const [ann, amy, bo, cy] = [await player('Ann', a.id), await player('Amy', a.id), await player('Bo', b.id), await player('Cy', c.id)];
    const trivia = (await t.call(routes.createGame, { cookie, body: { name: 'Trivia' } })).body;
    const duel = (await t.call(routes.createGame, { cookie, body: { name: 'Duel', type: 'roundrobin' } })).body;
    // A and B share 1st, so they are level on 10 points with the same finishes; C has 3.
    await t.call(routes.submitResults, {
      cookie,
      params: { id: trivia.id },
      body: {
        ranks: [
          { teamId: a.id, rank: 1 },
          { teamId: b.id, rank: 1 },
          { teamId: c.id, rank: 3 },
        ],
      },
    });

    const start = (teamIds: string[], participants: string[]) => t.call(routes.startTiebreak, { cookie, body: { gameId: duel.id, teamIds, participants } });
    expect((await start([a.id, c.id], [ann.id, cy.id])).status).toBe(409);
    expect((await start([a.id, b.id], [ann.id, cy.id])).status).toBe(400);
    expect((await start([a.id, b.id], [ann.id, amy.id])).status).toBe(400);
    expect((await t.call(routes.startTiebreak, { body: { gameId: duel.id, teamIds: [a.id, b.id], participants: [ann.id, bo.id] } })).status).toBe(401);

    const started = await start([a.id, b.id], [ann.id, bo.id]);
    expect(started.status).toBe(200);
    const [tie] = (await t.call(routes.listTiebreaks, { cookie })).body;
    expect(tie).toMatchObject({ gameId: duel.id, teamIds: [a.id, b.id], points: 10, participants: [ann.id, bo.id], ranks: null });
    expect(started.body.state).toMatchObject({ phase: 'overview', gameId: duel.id, tiebreak: tie.id });

    // The round robin schedules only the tied teams, and every phase keeps the tiebreaker.
    const turn = (await command({ type: 'start' })).body.state;
    expect(turn).toMatchObject({ phase: 'turn', tiebreak: tie.id, rounds: [[a.id, b.id]] });
    await command({ type: 'startRound' });
    expect((await command({ type: 'won', teamId: c.id })).status).toBe(409);
    expect((await command({ type: 'won', teamId: b.id })).body.state).toMatchObject({ phase: 'results', tiebreak: tie.id });

    const save = (ranks: { teamId: string; rank: number }[]) => t.call(routes.submitTiebreakResults, { cookie, params: { id: tie.id }, body: { ranks } });
    expect(
      (
        await save([
          { teamId: b.id, rank: 1 },
          { teamId: c.id, rank: 2 },
        ])
      ).status,
    ).toBe(400);
    expect((await save([{ teamId: b.id, rank: 1 }])).status).toBe(400);
    const saved = await save([
      { teamId: b.id, rank: 1 },
      { teamId: a.id, rank: 2 },
    ]);
    expect(saved.body.ranks).toEqual([
      { teamId: b.id, rank: 1 },
      { teamId: a.id, rank: 2 },
    ]);

    // The duel scored nothing and is not completed; the tiebreaker only orders A and B.
    const results = (await t.call(routes.listResults, { cookie })).body;
    expect(results.filter((r: any) => r.gameId === duel.id)).toEqual([]);
    expect((await t.call(routes.getGame, { cookie, params: { id: duel.id } })).body.completed).toBe(false);
    const teams = (await t.call(routes.listTeams, { cookie })).body;
    const tiebreaks = (await t.call(routes.listTiebreaks, { cookie })).body;
    expect(computeStandings(teams, results, [10, 6, 3, 1], tiebreaks).map((s) => [s.team.name, s.points, s.place, s.decidedBy])).toEqual([
      ['B', 10, 1, 'tiebreak'],
      ['A', 10, 2, 'tiebreak'],
      ['C', 3, 3, null],
    ]);

    // A plain overview of the same game is the game again, with its own lineup.
    expect((await command({ type: 'overview', gameId: duel.id })).body.state).toMatchObject({ tiebreak: null });

    // Deleting the game keeps the result; a fresh scoreboard clears it.
    await t.call(routes.deleteGame, { cookie, params: { id: duel.id } });
    expect((await t.call(routes.listTiebreaks, { cookie })).body[0]).toMatchObject({
      gameId: null,
      ranks: [
        { teamId: b.id, rank: 1 },
        { teamId: a.id, rank: 2 },
      ],
    });
    await t.call(routes.clearAllResults, { cookie });
    expect((await t.call(routes.listTiebreaks, { cookie })).body).toEqual([]);
  });

  it('drops a tiebreaker that was set up but never played once the host sets up another', async () => {
    const before = (await t.call(routes.listTiebreaks, { cookie })).body.length;
    const [d, e] = [await team('D'), await team('E')];
    const [dee, eve] = [await player('Dee', d.id), await player('Eve', e.id)];
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Again' } })).body;
    const body = { gameId: game.id, teamIds: [d.id, e.id], participants: [dee.id, eve.id] };
    expect((await t.call(routes.startTiebreak, { cookie, body })).status).toBe(200);
    expect((await t.call(routes.startTiebreak, { cookie, body })).status).toBe(200);
    expect((await t.call(routes.listTiebreaks, { cookie })).body).toHaveLength(before + 1);
  });
});
