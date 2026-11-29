import { GAME_TRANSLATED_FIELDS, routes, type Language } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import { games } from '@playgiving/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Realtime } from '../realtime/socket.ts';
import { readSettings, saveSettings } from '../settings/store.ts';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { TranslationService } from './service.ts';
import type { Translate, TranslationRequest } from './translator.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

const quiet: Realtime = { changed: () => {}, changedEverywhere: () => {} } as unknown as Realtime;
/** A translator that tags each text with its language and remembers what it was asked. */
function fake(): { translate: Translate; calls: TranslationRequest[] } {
  const calls: TranslationRequest[] = [];
  const translate: Translate = async (request) => {
    calls.push(request);
    return Object.fromEntries(request.to.map((l) => [l, Object.fromEntries(Object.entries(request.fields).map(([k, v]) => [k, `[${l}] ${v}`]))]));
  };
  return { translate, calls };
}
const row = (id: string) => t.db.select().from(games).where(eq(games.id, id)).get()!;

describe('translations of the host text', () => {
  it('translates games and the party text into the picked languages, never the words, and only once', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Charades', instructions: 'Act it out!', type: 'guess', words: ['Turkey'] } })).body;
    saveSettings(t.db, t.roomId, { language: 'en', translationLanguages: ['es', 'fr'], eventTitle: 'Feast Games', prizeText: 'A pie' });
    const { translate, calls } = fake();
    const service = new TranslationService({ db: t.db, realtime: quiet, translatorFor: () => translate });

    expect(service.pending(t.roomId)).toBe(2 * 2);
    await service.run(t.roomId);
    expect(service.pending(t.roomId)).toBe(0);
    expect(row(game.id).translations.es).toMatchObject({ name: '[es] Charades', instructions: '[es] Act it out!' });
    expect(readSettings(t.db, t.roomId).translations.fr).toMatchObject({ eventTitle: '[fr] Feast Games', prizeText: '[fr] A pie', joinMessage: '' });
    // Empty fields are not sent, and game words are never fields to translate: they go along as words to keep.
    expect(calls.map((c) => Object.keys(c.fields))).toContainEqual(['name', 'instructions']);
    expect(JSON.stringify(calls.map((c) => c.fields))).not.toContain('Turkey');
    expect(calls.find((c) => c.fields.name === 'Charades')?.keep).toEqual(['Turkey']);

    calls.length = 0;
    await service.run(t.roomId);
    expect(calls).toEqual([]);
    const listed = (await t.call(routes.getGame, { cookie, params: { id: game.id } })).body;
    expect(Object.keys(listed.translations).sort()).toEqual(['es', 'fr']);
  });

  it('retranslates only what changed, and everything when the room language changes', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Relay', instructions: 'Run!' } })).body;
    const { translate, calls } = fake();
    const service = new TranslationService({ db: t.db, realtime: quiet, translatorFor: () => translate });
    await service.run(t.roomId);
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { instructions: 'Run fast!' } });
    calls.length = 0;
    await service.run(t.roomId);
    expect(calls.map((c) => c.fields.name)).toEqual(['Relay']);
    expect(row(game.id).translations.es?.instructions).toBe('[es] Run fast!');

    saveSettings(t.db, t.roomId, { language: 'es' });
    // English is now a target and Spanish the source: every piece is stale again.
    expect(service.pending(t.roomId)).toBeGreaterThan(0);
    calls.length = 0;
    await service.run(t.roomId);
    expect(new Set(calls.map((c) => c.from))).toEqual(new Set<Language>(['es']));
    expect(calls.every((c) => c.to.includes('fr') && !c.to.includes('es'))).toBe(true);
    saveSettings(t.db, t.roomId, { language: 'en' });
  });

  it('drops a translation of text the host edited while it was being translated', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Pie Toss', instructions: 'Toss it' } })).body;
    const { translate: tag } = fake();
    let edited = false;
    const translate: Translate = async (request) => {
      if (request.fields.name === 'Pie Toss' && !edited) {
        edited = true;
        t.db.update(games).set({ instructions: 'Toss it high' }).where(eq(games.id, game.id)).run();
      }
      return tag(request);
    };
    const service = new TranslationService({ db: t.db, realtime: quiet, translatorFor: () => translate });
    await service.run(t.roomId);
    // The run that saw the edit threw its result away; the next one translates the new text.
    expect(row(game.id).translations.es?.instructions ?? null).not.toBe('[es] Toss it');
    await service.run(t.roomId);
    expect(row(game.id).translations.es?.instructions).toBe('[es] Toss it high');
    expect(GAME_TRANSLATED_FIELDS).toEqual(['name', 'instructions']);
  });

  it('reports a failed or incomplete translation and tries again on the next run', async () => {
    await t.call(routes.createGame, { cookie, body: { name: 'Limbo', instructions: 'How low?' } });
    let fail = true;
    const { translate: tag } = fake();
    const translate: Translate = async (request) => (fail ? { es: { name: 'Limbo' } } : tag(request));
    const service = new TranslationService({ db: t.db, realtime: quiet, translatorFor: () => translate });
    await service.run(t.roomId);
    expect(service.status(t.roomId)).toMatchObject({ available: true, error: 'The translation came back incomplete.' });
    expect(service.pending(t.roomId)).toBeGreaterThan(0);
    fail = false;
    await service.run(t.roomId);
    expect(service.status(t.roomId)).toMatchObject({ pending: 0, error: null });
  });

  it("keeps the host's own translation through changes to the original, until the host regenerates", async () => {
    saveSettings(t.db, t.roomId, { language: 'en', translationLanguages: ['es', 'fr'] });
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Sack Race', instructions: 'Hop!' } })).body;
    const { translate, calls } = fake();
    const service = new TranslationService({ db: t.db, realtime: quiet, translatorFor: () => translate });
    await service.run(t.roomId);
    expect(row(game.id).translations.es).toMatchObject({ name: '[es] Sack Race' });

    const fixed = await t.call(routes.setGameTranslation, {
      cookie,
      params: { id: game.id },
      body: { language: 'es', name: 'Carrera de sacos', instructions: '¡Salta!' },
    });
    expect(fixed.body.translations.es).toMatchObject({ name: 'Carrera de sacos', edited: true });
    expect(
      (await t.call(routes.setGameTranslation, { cookie, params: { id: game.id }, body: { language: 'en', name: 'x', instructions: '' } })).body.code,
    ).toBe('translationIsRoomLanguage');

    // The original changes: French is translated again, the host's Spanish stays as they wrote it.
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { instructions: 'Hop to the end!' } });
    calls.length = 0;
    await service.run(t.roomId);
    expect(calls.filter((c) => c.fields.name === 'Sack Race').map((c) => c.to)).toEqual([['fr']]);
    expect(row(game.id).translations).toMatchObject({ es: { name: 'Carrera de sacos', edited: true }, fr: { instructions: '[fr] Hop to the end!' } });
    expect(service.pending(t.roomId)).toBe(0);

    // Regenerating drops the host's translation too, and the AI makes every language afresh.
    expect((await t.call(routes.regenerateGameTranslations, { cookie, params: { id: game.id } })).body.translations).toEqual({});
    await service.run(t.roomId);
    expect(row(game.id).translations.es).toEqual(expect.objectContaining({ name: '[es] Sack Race' }));
    expect(row(game.id).translations.es?.edited).toBeUndefined();
  });

  it('does nothing without a translator', () => {
    const service = new TranslationService({ db: t.db, realtime: quiet, translatorFor: () => null });
    service.schedule(t.roomId);
    expect(service.status(t.roomId)).toMatchObject({ available: false, running: false });
  });
});
