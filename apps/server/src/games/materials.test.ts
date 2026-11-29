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

type Item = { id: string; name: string; perTeam: boolean; ready: boolean };

describe('materials', () => {
  it('starts a new game with its materials unchecked, and none for a game that needs none', async () => {
    expect((await t.call(routes.createGame, { cookie, body: { name: 'Nothing needed' } })).body.materials).toEqual([]);
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Straws', materials: [{ name: '10 straws', perTeam: true }, { name: 'A table' }] } }))
      .body;
    expect(game.materials).toEqual([
      { id: expect.any(String), name: '10 straws', perTeam: true, ready: false },
      { id: expect.any(String), name: 'A table', perTeam: false, ready: false },
    ]);
  });

  it('saves the checklist the host edits: checkmarks, new items, and removals', async () => {
    const game = (
      await t.call(routes.createGame, {
        cookie,
        body: {
          name: 'Cups',
          materials: [
            { name: '9 cups', perTeam: true },
            { name: '9 balls', perTeam: true },
          ],
        },
      })
    ).body;
    const [cups, balls] = game.materials as Item[];
    const saved = (
      await t.call(routes.updateGame, {
        cookie,
        params: { id: game.id },
        body: {
          materials: [
            { ...cups!, ready: true },
            { ...cups!, name: 'Same id twice' },
            { name: 'A table', perTeam: false, ready: false },
          ],
        },
      })
    ).body.materials as Item[];
    // Checked stays checked, a repeated id keeps its first item, the new one gets an id, and the balls are gone.
    expect(saved).toEqual([
      { ...cups!, ready: true },
      { id: expect.any(String), name: 'A table', perTeam: false, ready: false },
    ]);
    expect(saved.some((m) => m.id === balls!.id)).toBe(false);
    expect(
      (await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { materials: [{ name: '  ', perTeam: false, ready: false }] } })).body.code,
    ).toBe('materialNameRequired');
  });

  it("copies a library game's materials, unchecked", async () => {
    const game = (await t.call(routes.createGameFromTemplate, { cookie, body: { templateId: 'stache-and-dash' } })).body;
    expect((game.materials as Item[]).map(({ name, perTeam, ready }) => [name, perTeam, ready])).toEqual([
      ['2 tables (start and end)', false, false],
      ['Water bottle', true, false],
      ['10 straws', true, false],
    ]);
    // Library items read in every language, and keep their translations through the host's checkmarks.
    const straws = (game.materials as (Item & { translations?: Record<string, string> })[])[2]!;
    expect(straws.translations?.es).toBeTruthy();
    const checked = (
      await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { materials: game.materials.map((m: Item) => ({ ...m, ready: true })) } })
    ).body;
    expect(checked.materials[2]).toEqual({ ...straws, ready: true });
  });
});
