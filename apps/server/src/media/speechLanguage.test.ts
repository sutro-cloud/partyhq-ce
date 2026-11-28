import { routes, type Language } from '@playgiving/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { voiceDirection } from './speech.ts';

const apps: TestApp[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.stop()));
});

async function until(check: () => boolean | Promise<boolean>): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('Timed out waiting.');
}

describe('voice clips in the room language', () => {
  it('speaks the actions in the room language, untranslated, and again when the room language changes', async () => {
    const said: { text: string; language: Language }[] = [];
    const t = await startTestApp({ speak: async (text, language) => (said.push({ text, language }), Buffer.from(`mp3:${language}:${text}`)) });
    apps.push(t);
    const cookie = t.hostCookie();
    const clip = async (id: string) => (await t.call(routes.getGame, { cookie, params: { id } })).body.speech['¡PAVO!'] as string | undefined;

    await t.call(routes.updateSettings, { cookie, body: { language: 'es' } });
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Simón dice', type: 'randomaction', words: ['¡PAVO!'] } })).body;
    await until(async () => Boolean(await clip(game.id)));
    expect(said).toEqual([{ text: '¡PAVO!', language: 'es' }]);
    const spanish = await clip(game.id);

    // Each language has its own clip: switching the room to French makes a French one of the same words.
    await t.call(routes.updateSettings, { cookie, body: { language: 'fr' } });
    await until(async () => (await clip(game.id)) !== undefined && (await clip(game.id)) !== spanish);
    expect(said[1]).toEqual({ text: '¡PAVO!', language: 'fr' });
  });

  it('asks the voice for the language, and leaves English as it always was', () => {
    expect(voiceDirection('ja')).toContain('Japanese');
    expect(voiceDirection('en')).not.toContain('Speak English');
  });
});
