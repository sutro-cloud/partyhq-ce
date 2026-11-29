import { routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

describe('results', () => {
  it('replaces a game ranking idempotently and lists it', async () => {
    const [a, b, c] = await Promise.all(
      ['A', 'B', 'C'].map(async (name) => (await t.call(routes.createTeam, { cookie, body: { name, color: '#ff4d4d' } })).body),
    );
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Trivia' } })).body;
    const other = (await t.call(routes.createGame, { cookie, body: { name: 'Other' } })).body;
    await t.call(routes.submitResults, { cookie, params: { id: other.id }, body: { ranks: [{ teamId: a.id, rank: 1 }] } });

    const first = {
      ranks: [
        { teamId: a.id, rank: 1 },
        { teamId: b.id, rank: 2 },
        { teamId: c.id, rank: 3 },
      ],
    };
    const submitted = await t.call(routes.submitResults, { cookie, params: { id: game.id }, body: first });
    expect(submitted.body).toEqual(first.ranks.map((r) => ({ gameId: game.id, ...r })));
    expect((await t.call(routes.submitResults, { cookie, params: { id: game.id }, body: first })).body).toEqual(submitted.body);

    const rerank = await t.call(routes.submitResults, {
      cookie,
      params: { id: game.id },
      body: {
        ranks: [
          { teamId: c.id, rank: 1 },
          { teamId: a.id, rank: 2 },
        ],
      },
    });
    expect(rerank.body.map((r: any) => r.teamId)).toEqual([c.id, a.id]);

    const all = (await t.call(routes.listResults, { cookie })).body;
    expect(all.filter((r: any) => r.gameId === game.id)).toHaveLength(2);
    expect(all.filter((r: any) => r.gameId === other.id)).toHaveLength(1);

    expect((await t.call(routes.clearResults, { cookie, params: { id: game.id } })).status).toBe(200);
    const remaining = (await t.call(routes.listResults, { cookie })).body;
    expect(remaining.filter((r: any) => r.gameId === game.id)).toEqual([]);
    expect(remaining.filter((r: any) => r.gameId === other.id)).toHaveLength(1);
    expect((await t.call(routes.getGame, { cookie, params: { id: game.id } })).body.completed).toBe(false);
    expect((await t.call(routes.getGame, { cookie, params: { id: other.id } })).body.completed).toBe(true);

    expect((await t.call(routes.clearAllResults, { cookie })).status).toBe(200);
    expect((await t.call(routes.listResults, { cookie })).body).toEqual([]);
    expect((await t.call(routes.getGame, { cookie, params: { id: other.id } })).body.completed).toBe(false);
    expect((await t.call(routes.clearAllResults, {})).status).toBe(401);
  });

  it('rejects unknown games and teams, and duplicate teams', async () => {
    const team = (await t.call(routes.createTeam, { cookie, body: { name: 'Z', color: '#ff4d4d' } })).body;
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Edge' } })).body;
    expect((await t.call(routes.submitResults, { cookie, params: { id: 'ghost' }, body: { ranks: [{ teamId: team.id, rank: 1 }] } })).status).toBe(404);
    expect((await t.call(routes.submitResults, { cookie, params: { id: game.id }, body: { ranks: [{ teamId: 'ghost', rank: 1 }] } })).status).toBe(404);
    const twice = await t.call(routes.submitResults, {
      cookie,
      params: { id: game.id },
      body: {
        ranks: [
          { teamId: team.id, rank: 1 },
          { teamId: team.id, rank: 2 },
        ],
      },
    });
    expect(twice.status).toBe(400);
  });

  it('merges stored settings over the defaults', async () => {
    expect((await t.call(routes.getSettings, { cookie })).body).toEqual({
      language: 'en',
      translationLanguages: [],
      translations: {},
      eventTitle: 'PartyHQ',
      prizeText: '',
      pointsByRank: [10, 6, 3, 1],
      reactionCooldownSec: 4,
      superCelebrations: true,
      wifiName: '',
      wifiPassword: '',
      joinMessage: '',
      pickNameAtLogin: false,
      podiumPhotos: false,
      defaultMusic: null,
      podiumMusic: null,
      lobbyMusic: null,
      tourMusic: null,
    });
    const updated = await t.call(routes.updateSettings, { cookie, body: { prizeText: 'A golden turkey' } });
    expect(updated.body).toEqual({
      language: 'en',
      translationLanguages: [],
      translations: {},
      eventTitle: 'PartyHQ',
      prizeText: 'A golden turkey',
      pointsByRank: [10, 6, 3, 1],
      reactionCooldownSec: 4,
      superCelebrations: true,
      wifiName: '',
      wifiPassword: '',
      joinMessage: '',
      pickNameAtLogin: false,
      podiumPhotos: false,
      defaultMusic: null,
      podiumMusic: null,
      lobbyMusic: null,
      tourMusic: null,
    });
    expect((await t.call(routes.getSettings, { cookie })).body.prizeText).toBe('A golden turkey');
  });

  it('keeps a join message of up to 100 characters', async () => {
    const saved = await t.call(routes.updateSettings, { cookie, body: { joinMessage: '  Grab a plate first!  ' } });
    expect(saved.body.joinMessage).toBe('Grab a plate first!');
    expect((await t.call(routes.updateSettings, { cookie, body: { joinMessage: 'x'.repeat(101) } })).status).toBe(400);
    expect((await t.call(routes.getSettings, { cookie })).body.joinMessage).toBe('Grab a plate first!');
  });
});
