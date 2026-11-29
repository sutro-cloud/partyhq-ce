import { z } from 'zod';
import { Language } from './languages.ts';

/**
 * Host content that explains a game or the party, translated by AI into the languages the host picks. Game words,
 * actions, and throw-off words are never translated: everyone has to say the same word.
 */
export const GAME_TRANSLATED_FIELDS = ['name', 'instructions'] as const;
export const SETTINGS_TRANSLATED_FIELDS = ['eventTitle', 'prizeText', 'joinMessage'] as const;
export type GameTranslatedField = (typeof GAME_TRANSLATED_FIELDS)[number];
export type SettingsTranslatedField = (typeof SETTINGS_TRANSLATED_FIELDS)[number];

/**
 * `source` fingerprints the text and language it was translated from, so an edit marks it stale. `edited` marks one the
 * host wrote or fixed by hand: the AI never replaces it, even after the original changes, until the host regenerates.
 */
export const GameTranslation = z.object({ name: z.string(), instructions: z.string(), source: z.string(), edited: z.boolean().optional() });
export type GameTranslation = z.infer<typeof GameTranslation>;
export const SettingsTranslation = z.object({
  eventTitle: z.string(),
  prizeText: z.string(),
  joinMessage: z.string(),
  source: z.string(),
  edited: z.boolean().optional(),
});
export type SettingsTranslation = z.infer<typeof SettingsTranslation>;

export const GameTranslations = z.partialRecord(Language, GameTranslation);
export type GameTranslations = z.infer<typeof GameTranslations>;
export const SettingsTranslations = z.partialRecord(Language, SettingsTranslation);
export type SettingsTranslations = z.infer<typeof SettingsTranslations>;

/** A short, stable fingerprint (FNV-1a) of the source language and text, the same on the server and in the browser. */
export function contentFingerprint(sourceLanguage: Language, texts: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const char of [sourceLanguage, ...texts].join('\u0000')) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

type Translatable<F extends string> = Record<F, string> & { translations: Partial<Record<Language, Record<F, string> & { source: string; edited?: boolean }>> };

/**
 * The fields in `language`: the host's own translation, else the AI's when it is up to date with the source, else the
 * source as the host wrote it.
 */
export function localized<F extends string, T extends Translatable<F>>(item: T, fields: readonly F[], language: Language, sourceLanguage: Language): T {
  if (language === sourceLanguage) return item;
  const translation = item.translations[language];
  if (
    !translation ||
    (!translation.edited &&
      translation.source !==
        contentFingerprint(
          sourceLanguage,
          fields.map((f) => item[f]),
        ))
  )
    return item;
  return { ...item, ...Object.fromEntries(fields.map((f) => [f, translation[f]])) };
}

/** The languages `item` can be read in besides its own: the host's translations, and the AI's that are up to date. */
export function translatedLanguages<F extends string>(item: Translatable<F>, fields: readonly F[], sourceLanguage: Language): Language[] {
  const fingerprint = contentFingerprint(
    sourceLanguage,
    fields.map((f) => item[f]),
  );
  return (Object.keys(item.translations) as Language[]).filter((language) => {
    const translation = item.translations[language];
    return language !== sourceLanguage && translation && (translation.edited || translation.source === fingerprint);
  });
}

/** The languages, among `targets`, the AI should translate: missing or out of date, and not written by the host. */
export function staleLanguages<F extends string>(
  item: Translatable<F>,
  fields: readonly F[],
  targets: readonly Language[],
  sourceLanguage: Language,
): Language[] {
  const fingerprint = contentFingerprint(
    sourceLanguage,
    fields.map((f) => item[f]),
  );
  return targets.filter(
    (language) => language !== sourceLanguage && !item.translations[language]?.edited && item.translations[language]?.source !== fingerprint,
  );
}

/**
 * Where a room's translations stand, for the host. A piece is one game, or the party's text, in one language: `total`
 * counts every piece the room's languages call for, and `pending` the ones not translated yet.
 */
export const TranslationStatus = z.object({
  available: z.boolean(),
  pending: z.number().int().min(0),
  total: z.number().int().min(0),
  running: z.boolean(),
  error: z.string().nullable(),
});
export type TranslationStatus = z.infer<typeof TranslationStatus>;

/** The language the game library is written in; its files carry translations into the others. */
export const LIBRARY_LANGUAGE: Language = 'en';

type GameText = Record<GameTranslatedField, string> & { translations: GameTranslations };

/**
 * A library game's text for a room. It comes in the room's language when the library has an up-to-date translation
 * into it, and every other up-to-date version (the original included) comes along as a translation of that text, so a
 * new game needs no AI. Without a translation into the room's language, the original stays the text.
 */
export function libraryGameText(template: GameText, room: Language): GameText {
  const text = (item: Record<GameTranslatedField, string>) =>
    Object.fromEntries(GAME_TRANSLATED_FIELDS.map((f) => [f, item[f]])) as Record<GameTranslatedField, string>;
  const original = text(template);
  const fingerprint = contentFingerprint(
    LIBRARY_LANGUAGE,
    GAME_TRANSLATED_FIELDS.map((f) => original[f]),
  );
  const versions = new Map<Language, Record<GameTranslatedField, string>>([[LIBRARY_LANGUAGE, original]]);
  for (const [language, translation] of Object.entries(template.translations) as [Language, GameTranslation][]) {
    if (translation.source === fingerprint) versions.set(language, text(translation));
  }
  const source = versions.get(room) ?? original;
  const roomFingerprint = contentFingerprint(
    room,
    GAME_TRANSLATED_FIELDS.map((f) => source[f]),
  );
  const translations: GameTranslations = {};
  for (const [language, version] of versions) if (language !== room) translations[language] = { ...version, source: roomFingerprint };
  return { ...source, translations };
}
