/**
 * Loads every language's catalog and checks what the typecheck cannot: that each message function runs with sample
 * values (plural rules, list formatting), and that no text was left in English by mistake. Words that are the same in
 * every language (brands, product names, codes) go in SAME_EVERYWHERE. Run: node scripts/check-catalogs.ts [app root]
 */
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..'));
const MESSAGES = path.join(ROOT, 'src/i18n/messages');
const SAME_EVERYWHERE =
  /^(PartyHQ|YouTube|Instagram|OpenAI|Google|Gemini|Wi-?Fi|QR|OK|LOL|TV|PIN|URL|GIF|MP3|M4A|MP4|WAV|OGG|#rrggbb|[\p{Emoji}\s\d#:.,!?…·•()+\-–—/%]*)$/iu;
const SAMPLES: unknown[][] = [[3, 3, 3], ['Ana', 'Ben', 'Cy'], [['Ana', 'Ben'], 3, 3], [{ name: 'Ana', count: 3 }]];

type Tree = { [key: string]: Tree | string | ((...args: unknown[]) => unknown) };

function leaves(tree: Tree, prefix = ''): [string, Tree[string]][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null ? leaves(value as Tree, `${prefix}${key}.`) : [[`${prefix}${key}`, value] as [string, Tree[string]]],
  );
}

function render(value: Tree[string]): string | null {
  if (typeof value === 'string') return value;
  if (typeof value !== 'function') return null;
  for (const args of SAMPLES) {
    try {
      const out = value(...args);
      if (typeof out === 'string') return out;
    } catch {
      // Try the next shape of arguments.
    }
  }
  return null;
}

const languages = readdirSync(MESSAGES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const load = async (language: string) => (await import(pathToFileURL(path.join(MESSAGES, language, 'index.ts')).href))[language] as Tree;
const english = new Map(leaves(await load('en')));
let broken = 0;

for (const language of languages.filter((l) => l !== 'en')) {
  const catalog = new Map(leaves(await load(language)));
  const crashed = [...catalog].filter(([, value]) => typeof value === 'function' && render(value) === null).map(([key]) => key);
  const untranslated = [...catalog].filter(([key, value]) => {
    const text = render(value);
    return text !== null && text === render(english.get(key)!) && !SAME_EVERYWHERE.test(text.trim());
  });
  broken += crashed.length;
  console.log(`${language}: ${catalog.size} messages, ${crashed.length} that crash, ${untranslated.length} identical to English`);
  for (const key of crashed) console.log(`  crashes: ${key}`);
  for (const [key, value] of untranslated) console.log(`  same as English: ${key} = ${JSON.stringify(render(value)).slice(0, 70)}`);
}

if (broken) process.exit(1);
