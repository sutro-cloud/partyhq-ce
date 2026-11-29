import { describe, expect, it } from 'vitest';
import {
  contentFingerprint,
  libraryGameText,
  localized,
  staleLanguages,
  translatedLanguages,
  GAME_TRANSLATED_FIELDS,
  type GameTranslations,
} from './content.ts';

const text = { name: 'Pie Toss', instructions: 'Toss the pie.' };
const english = contentFingerprint('en', Object.values(text));
const template = (translations: GameTranslations) => ({ ...text, translations });

describe('libraryGameText', () => {
  it('brings a library game in the room language, with the other languages already up to date', () => {
    const game = libraryGameText(
      template({
        es: { name: 'Lanza el pastel', instructions: 'Lanza el pastel.', source: english },
        fr: { name: 'Lancer de tarte', instructions: 'Lance la tarte.', source: english },
      }),
      'es',
    );
    expect(game).toMatchObject({ name: 'Lanza el pastel', instructions: 'Lanza el pastel.' });
    expect(Object.keys(game.translations).sort()).toEqual(['en', 'fr']);
    // Written in Spanish, the room needs no translating into English or French: both are fresh against the Spanish text.
    expect(staleLanguages(game, GAME_TRANSLATED_FIELDS, ['en', 'fr', 'de'], 'es')).toEqual(['de']);
    expect(localized(game, GAME_TRANSLATED_FIELDS, 'en', 'es').name).toBe('Pie Toss');
  });

  it('keeps the original when the library has no up-to-date translation into the room language', () => {
    const stale = { name: 'Old', instructions: '', source: 'nope' };
    const game = libraryGameText(template({ de: stale, fr: { ...stale, source: english, name: 'Lancer de tarte' } }), 'de');
    expect(game.name).toBe('Pie Toss');
    expect(Object.keys(game.translations).sort()).toEqual(['en', 'fr']);
    expect(libraryGameText(template({}), 'en')).toEqual({ ...text, translations: {} });
  });
});

describe('translations the host edited', () => {
  it('outlast changes to the original: shown to readers, and never handed back to the AI', () => {
    const old = contentFingerprint('en', ['Pie Toss', 'Toss the pie.']);
    const game = {
      name: 'Pie Toss',
      instructions: 'Toss the pie far.',
      translations: { es: { name: 'Pastelazo', instructions: 'Lanza.', source: old, edited: true }, fr: { name: 'Tarte', instructions: '', source: old } },
    };
    expect(localized(game, GAME_TRANSLATED_FIELDS, 'es', 'en').name).toBe('Pastelazo');
    expect(localized(game, GAME_TRANSLATED_FIELDS, 'fr', 'en').name).toBe('Pie Toss');
    expect(staleLanguages(game, GAME_TRANSLATED_FIELDS, ['es', 'fr'], 'en')).toEqual(['fr']);
  });
});

describe('translatedLanguages', () => {
  it("lists the languages a game reads in: the host's own and the AI's up-to-date ones", () => {
    const fresh = contentFingerprint('en', ['Pie Toss', 'Toss the pie.']);
    const game = { ...text, translations: { es: { ...text, source: fresh }, fr: { ...text, source: 'old' }, de: { ...text, source: 'old', edited: true } } };
    expect(translatedLanguages(game, GAME_TRANSLATED_FIELDS, 'en').sort()).toEqual(['de', 'es']);
  });
});
