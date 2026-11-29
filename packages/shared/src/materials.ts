import { z } from 'zod';
import { LIBRARY_LANGUAGE, contentFingerprint } from './i18n/content.ts';
import { LANGUAGES, Language } from './i18n/languages.ts';

export const MATERIALS_MAX = 20;
const MaterialName = z.string().trim().min(1, 'materialNameRequired').max(120);

/** A library material's name in the app's other languages. */
export const MaterialTranslations = z.partialRecord(Language, z.string().trim().min(1).max(120));
export type MaterialTranslations = z.infer<typeof MaterialTranslations>;

/**
 * Something a game needs on the day. `perTeam` means one for each team; `ready` is the host's checkmark. An item with
 * `translations` came from the library: it reads in each host's language, so it can't be renamed or removed until
 * the host customizes the list, which turns it into the host's own words.
 */
export const Material = z.object({
  id: z.string().min(1).max(40),
  name: MaterialName,
  perTeam: z.boolean(),
  ready: z.boolean(),
  translations: MaterialTranslations.optional(),
});
export type Material = z.infer<typeof Material>;

/** A material as written in a game's definition (the library, a new game): not checked off yet. */
export const MaterialSpec = z.object({
  name: MaterialName,
  perTeam: z.boolean().default(false),
  translations: MaterialTranslations.optional(),
  /** The fingerprint of the name the translations were made from (`contentFingerprint`), so an edited name shows them stale. */
  source: z.string().optional(),
});
export type MaterialSpec = z.infer<typeof MaterialSpec>;

/** The checklist as the host saves it: a new item comes without an id, and the server gives it one. */
export const MaterialEdit = Material.extend({ id: Material.shape.id.optional() });

/** How ready a game's materials are; null for a game that needs none. */
export function materialsStatus(materials: readonly Material[]): { ready: number; total: number } | null {
  return materials.length === 0 ? null : { ready: materials.filter((m) => m.ready).length, total: materials.length };
}

/** A material's name in `language`: a library item's translation when it has one, else its name as written. */
export const materialName = (material: Pick<Material, 'name' | 'translations'>, language: Language): string =>
  material.translations?.[language] ?? material.name;

/** Whether an item came from the library and so reads in every language, but can't be renamed or removed. */
export const isLibraryMaterial = (material: Pick<Material, 'translations'>): boolean => material.translations !== undefined;

/** A library material is up to date when it reads in every language, translated from the name it has now. */
export const libraryMaterialFresh = (material: MaterialSpec): boolean =>
  material.source === contentFingerprint(LIBRARY_LANGUAGE, [material.name]) &&
  LANGUAGES.every((language) => language === LIBRARY_LANGUAGE || material.translations?.[language] !== undefined);
