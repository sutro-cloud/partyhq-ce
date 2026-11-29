import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GAME_TRANSLATED_FIELDS, LANGUAGES, LIBRARY_LANGUAGE, libraryMaterialFresh, routes, staleLanguages, type GameTemplate } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { loadGameTemplates, TEMPLATES_DIR } from './templates.ts';

let t: TestApp;
let host: string;
let guest: string;

beforeAll(async () => {
  t = await startTestApp();
  host = t.hostCookie();
  await t.call(routes.createPlayer, { cookie: host, body: { name: 'Pat', username: 'pat', pin: '4321' } });
  guest = t.cookieFor('pat');
});
afterAll(() => t.stop());

const search = async (query: Record<string, string> = {}) =>
  (await t.call(routes.listGameTemplates, { cookie: host, query })).body as { templates: GameTemplate[]; tags: string[] };
const ids = async (query: Record<string, string>) => (await search(query)).templates.map((template) => template.id);

describe('the game library', () => {
  it('loads every template file in the repository', () => {
    const files = readdirSync(TEMPLATES_DIR).filter((file) => file.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    expect(loadGameTemplates().map((template) => `${template.id}.json`)).toEqual(expect.arrayContaining(files));
  });

  it('has every material translated, up to date with its name (run `just translate-library` after an edit)', () => {
    const stale = loadGameTemplates().flatMap((template) => template.materials.filter((m) => !libraryMaterialFresh(m)).map((m) => `${template.id}: ${m.name}`));
    expect(stale).toEqual([]);
  });

  it('comes translated into every language, up to date with each template (run `just translate-library` after an edit)', () => {
    const others = LANGUAGES.filter((language) => language !== LIBRARY_LANGUAGE);
    const stale = loadGameTemplates().flatMap((template) =>
      staleLanguages(template, GAME_TRANSLATED_FIELDS, others, LIBRARY_LANGUAGE).map((language) => `${template.id}: ${language}`),
    );
    expect(stale).toEqual([]);
  });

  it('lists every template, by name, with every tag for the filters', async () => {
    const { templates, tags } = await search();
    expect(templates.length).toBe(loadGameTemplates().length);
    expect(templates.map((template) => template.name)).toEqual([...templates.map((template) => template.name)].sort((a, b) => a.localeCompare(b)));
    expect(tags).toEqual([...new Set(templates.flatMap((template) => template.tags))].sort());
  });

  it('filters by type, play mode, and tag, and searches words anywhere, ignoring case and accents', async () => {
    expect(await ids({ type: 'guess' })).toEqual(['cheers-and-jeers', 'guess-who']);
    expect((await search({ playMode: 'turns' })).templates.every((template) => template.playMode === 'turns')).toBe(true);
    expect(await ids({ tag: 'elimination' })).toEqual(['jump-or-get-stuffed', 'out-of-the-loop']);
    expect(await ids({ q: 'SHAKÍRA' })).toEqual(['guess-who']);
    expect(await ids({ q: 'ping pong cupcake' })).toEqual(['the-dirty-dozen-cupcake-craze']);
    expect(await ids({ q: 'cups', type: 'countdown' })).toEqual(['copy-that']);
    expect(await ids({ q: 'nothing like this' })).toEqual([]);
  });

  it('is for hosts, and refuses a filter that is not one', async () => {
    expect((await t.call(routes.listGameTemplates, { cookie: guest })).status).toBe(403);
    expect((await t.call(routes.listGameTemplates, { cookie: host, query: { type: 'darts' } })).status).toBe(400);
  });
});

describe('adding a library game to a room', () => {
  it('makes a new game at the end of the list, with nothing from another room', async () => {
    await t.call(routes.createGame, { cookie: host, body: { name: 'Pie Toss' } });
    const made = await t.call(routes.createGameFromTemplate, { cookie: host, body: { templateId: 'guess-who' } });
    expect(made.status).toBe(200);
    const template = loadGameTemplates().find((entry) => entry.id === 'guess-who')!;
    expect(made.body).toMatchObject({
      name: template.name,
      emoji: template.emoji,
      instructions: template.instructions,
      type: 'guess',
      playMode: 'turns',
      durationSec: template.durationSec,
      words: template.words,
      completed: false,
      participants: null,
      video: null,
      music: null,
    });
    const games = (await t.call(routes.listGames, { cookie: host })).body;
    expect(games.at(-1).id).toBe(made.body.id);
  });

  it("arrives in the room's language, with the library's other translations already up to date", async () => {
    await t.call(routes.updateSettings, { cookie: host, body: { language: 'es', translationLanguages: ['en', 'ja'] } });
    const template = loadGameTemplates().find((entry) => entry.id === 'guess-who')!;
    const made = (await t.call(routes.createGameFromTemplate, { cookie: host, body: { templateId: 'guess-who' } })).body;
    expect(made).toMatchObject({ name: template.translations.es!.name, instructions: template.translations.es!.instructions, words: template.words });
    expect(made.translations.en).toMatchObject({ name: template.name, instructions: template.instructions });
    // Every other language comes along fresh against the Spanish text, so the room's translator has nothing to do.
    expect(Object.keys(made.translations).sort()).toEqual(LANGUAGES.filter((language) => language !== 'es').sort());
    expect(staleLanguages(made, GAME_TRANSLATED_FIELDS, LANGUAGES, 'es')).toEqual([]);
    // A library search finds games by their words in any language.
    expect((await search({ q: template.translations.es!.name })).templates.map((entry) => entry.id)).toContain('guess-who');
    await t.call(routes.updateSettings, { cookie: host, body: { language: 'en', translationLanguages: [] } });
  });

  it('keeps a template video as its link', async () => {
    const made = await t.call(routes.createGameFromTemplate, { cookie: host, body: { templateId: 'flip-and-catch' } });
    expect(made.body.video).toEqual({ kind: 'youtube', youtubeId: 'PhiVLWiXVLA' });
  });

  it('can add the same template twice, refuses unknown ones, and is for hosts', async () => {
    const first = await t.call(routes.createGameFromTemplate, { cookie: host, body: { templateId: 'copy-that' } });
    const second = await t.call(routes.createGameFromTemplate, { cookie: host, body: { templateId: 'copy-that' } });
    expect(second.body.id).not.toBe(first.body.id);
    expect((await t.call(routes.createGameFromTemplate, { cookie: host, body: { templateId: 'no-such-game' } })).status).toBe(404);
    expect((await t.call(routes.createGameFromTemplate, { cookie: guest, body: { templateId: 'copy-that' } })).status).toBe(403);
  });
});

describe('a template file', () => {
  const library = (files: Record<string, unknown>) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'playgiving-templates-'));
    for (const [name, content] of Object.entries(files)) writeFileSync(path.join(dir, name), JSON.stringify(content));
    return dir;
  };
  const valid = {
    name: 'Pie Toss',
    emoji: '🥧',
    instructions: 'Toss it.',
    type: 'countdown',
    playMode: 'together',
    durationSec: 60,
    ranking: 'first-wins',
    words: [],
    scene: 'toss',
    videoUrl: null,
    tags: ['toss'],
  };

  it('stops the server with its name when it is not right', () => {
    const dirs = [
      library({ 'pie-toss.json': { ...valid, typo: true } }),
      library({ 'Pie Toss.json': valid }),
      library({ 'pie-toss.json': { ...valid, type: 'darts' } }),
    ];
    try {
      expect(() => loadGameTemplates(dirs[0])).toThrow(/pie-toss\.json/);
      expect(() => loadGameTemplates(dirs[1])).toThrow(/Pie Toss\.json/);
      expect(() => loadGameTemplates(dirs[2])).toThrow(/pie-toss\.json: type/);
    } finally {
      dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true }));
    }
  });
});
