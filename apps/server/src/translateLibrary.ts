// Fills in the game library's translations. For each template, every language whose translation is missing or out of
// date with the English text is translated with the first admin's translation model and written back into the template's file.
// Safe to rerun: an up-to-date template is left alone. Run it after adding or editing a template; `--force` translates
// every template again (after the translator's instructions change, say).
// Usage: tsx src/translateLibrary.ts [--force]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  GAME_TRANSLATED_FIELDS,
  GameTemplateFile,
  LANGUAGES,
  LIBRARY_LANGUAGE,
  contentFingerprint,
  staleLanguages,
  libraryMaterialFresh,
  type GameTranslations,
} from '@playgiving/shared';
import { accounts, openDb } from '@playgiving/db';
import { asc } from 'drizzle-orm';
import { accountAi } from './ai.ts';
import { loadConfig } from './config.ts';
import { loadSecrets } from './secrets.ts';
import { TEMPLATES_DIR } from './games/templates.ts';
import { openAiTranslator, translateFields } from './translation/translator.ts';

const AT_ONCE = 4;
const config = loadConfig();
// The library is translated with the first admin's OpenAI key and translation model, as set in the admin portal.
const { db, close } = await openDb(config.dataDir);
const first = db.select({ id: accounts.id }).from(accounts).orderBy(asc(accounts.createdAt)).get();
const { keys, models } = accountAi(db, loadSecrets(config.dataDir, config.secretKey), first?.id ?? null);
close();
if (!keys.openai) {
  console.error('Translating the library needs an OpenAI key: add one in the admin portal (/admin/ai, AI keys).');
  process.exit(1);
}
const translate = openAiTranslator({ apiKey: keys.openai, model: models.translation });
const targets = LANGUAGES.filter((language) => language !== LIBRARY_LANGUAGE);
const force = process.argv.includes('--force');

/** Languages in a fixed order, so a rerun changes only the lines that changed. */
const ordered = <T>(byLanguage: Partial<Record<string, T>>) =>
  Object.fromEntries(targets.filter((language) => byLanguage[language] !== undefined).map((language) => [language, byLanguage[language]]));

async function translateTemplate(file: string): Promise<'done' | 'fresh' | 'failed'> {
  const full = path.join(TEMPLATES_DIR, file);
  const raw = JSON.parse(readFileSync(full, 'utf8')) as Record<string, unknown>;
  const template = GameTemplateFile.parse(raw);
  const stale = force ? targets : staleLanguages(template, GAME_TRANSLATED_FIELDS, targets, LIBRARY_LANGUAGE);
  const staleMaterials = template.materials.flatMap((material, i) => (force || !libraryMaterialFresh(material) ? [i] : []));
  if (stale.length === 0 && staleMaterials.length === 0) return 'fresh';
  try {
    const next: Record<string, unknown> = { ...raw };
    if (stale.length > 0) {
      const fields = Object.fromEntries(GAME_TRANSLATED_FIELDS.map((field) => [field, template[field]])) as Record<
        (typeof GAME_TRANSLATED_FIELDS)[number],
        string
      >;
      const source = contentFingerprint(LIBRARY_LANGUAGE, Object.values(fields));
      const translated = await translateFields(translate, LIBRARY_LANGUAGE, stale, fields, [...template.words, ...template.decoys]);
      const merged: GameTranslations = { ...template.translations };
      for (const language of stale) merged[language] = { ...translated[language]!, source };
      next.translations = ordered(merged);
    }
    if (staleMaterials.length > 0) {
      // Each item a field of its own, all in one request, so the model sees them together.
      const fields = Object.fromEntries(staleMaterials.map((i) => [`m${i}`, template.materials[i]!.name]));
      const translated = await translateFields(translate, LIBRARY_LANGUAGE, targets, fields);
      next.materials = (raw.materials as Record<string, unknown>[]).map((material, i) =>
        staleMaterials.includes(i)
          ? {
              ...material,
              translations: ordered(Object.fromEntries(targets.map((language) => [language, translated[language]![`m${i}`]]))),
              source: contentFingerprint(LIBRARY_LANGUAGE, [template.materials[i]!.name]),
            }
          : material,
      );
    }
    writeFileSync(full, `${JSON.stringify(next, null, 2)}\n`);
    console.log(
      `${file}: ${[stale.length > 0 && `translated into ${stale.join(', ')}`, staleMaterials.length > 0 && `${staleMaterials.length} materials translated`].filter(Boolean).join('; ')}`,
    );
    return 'done';
  } catch (error) {
    console.error(`${file}: ${error instanceof Error ? error.message : error}`);
    return 'failed';
  }
}

const files = readdirSync(TEMPLATES_DIR)
  .filter((file) => file.endsWith('.json'))
  .sort();
const outcomes: string[] = [];
for (let i = 0; i < files.length; i += AT_ONCE) outcomes.push(...(await Promise.all(files.slice(i, i + AT_ONCE).map(translateTemplate))));
const count = (outcome: string) => outcomes.filter((o) => o === outcome).length;
console.log(`\n${count('done')} translated, ${count('fresh')} already up to date, ${count('failed')} failed (model: ${models.translation}).`);
if (count('failed') > 0) process.exit(1);
