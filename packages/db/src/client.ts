import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { DEFAULT_SETTINGS, contentFingerprint, type Language } from '@playgiving/shared';
import * as schema from './schema.ts';

export type Db = BetterSQLite3Database<typeof schema>;

const MIGRATIONS = fileURLToPath(new URL('../drizzle', import.meta.url));

/**
 * Opens the database, migrating it to the latest schema. The game server owns migrations; the
 * admin service opens the same file with `waitForGame` and waits for the game server to finish them.
 */
export async function openDb(dataDir: string, { waitForGame = false }: { waitForGame?: boolean } = {}): Promise<{ db: Db; close: () => void }> {
  mkdirSync(dataDir, { recursive: true });
  const sqlite = new Database(path.join(dataDir, 'playgiving.db'));
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('busy_timeout = 5000');
  const db = drizzle(sqlite, { schema });
  if (waitForGame) {
    await waitForMigrations(sqlite);
  } else {
    // A migration that rebuilds a table drops the old one, which would cascade with foreign keys on.
    // SQLite ignores the pragma inside the migrator's transaction, so it is set around it instead.
    sqlite.pragma('foreign_keys = OFF');
    keepTranslationsThroughTaglineDrop(sqlite);
    migrate(db, { migrationsFolder: MIGRATIONS });
    const broken = sqlite.pragma('foreign_key_check') as unknown[];
    if (broken.length > 0) throw new Error(`The database has ${broken.length} broken references after migrating.`);
  }
  sqlite.pragma('foreign_keys = ON');
  return { db, close: () => sqlite.close() };
}

/**
 * Before migration 0022 drops the games' tagline, a translation's fingerprint covered the name, the tagline, and the
 * instructions. Rewrites each fingerprint that was up to date to cover only the name and instructions, so dropping
 * the tagline leaves the translations current instead of sending every game back to the AI. Does nothing once the
 * column is gone, so it runs once.
 */
function keepTranslationsThroughTaglineDrop(sqlite: Database.Database): void {
  const columns = (sqlite.prepare("select name from pragma_table_info('games')").all() as { name: string }[]).map((c) => c.name);
  if (!columns.includes('tagline')) return;
  const languageOf = new Map(
    (sqlite.prepare("select room_id as roomId, value from kv where key = 'settings'").all() as { roomId: string; value: string }[]).map((row) => [
      row.roomId,
      ((JSON.parse(row.value) as { language?: Language }).language ?? DEFAULT_SETTINGS.language) as Language,
    ]),
  );
  const rows = sqlite.prepare('select id, room_id as roomId, name, tagline, instructions, translations from games').all() as {
    id: string;
    roomId: string;
    name: string;
    tagline: string;
    instructions: string;
    translations: string;
  }[];
  const save = sqlite.prepare('update games set translations = ? where id = ?');
  sqlite.transaction(() => {
    for (const row of rows) {
      const language = languageOf.get(row.roomId) ?? DEFAULT_SETTINGS.language;
      const before = contentFingerprint(language, [row.name, row.tagline, row.instructions]);
      const after = contentFingerprint(language, [row.name, row.instructions]);
      const translations = JSON.parse(row.translations) as Record<string, { source: string; tagline?: string }>;
      for (const translation of Object.values(translations)) {
        if (translation.source === before) translation.source = after;
        delete translation.tagline;
      }
      save.run(JSON.stringify(translations), row.id);
    }
  })();
}

const WAIT_MS = 60_000;

async function waitForMigrations(sqlite: Database.Database): Promise<void> {
  const expected = (JSON.parse(readFileSync(path.join(MIGRATIONS, 'meta/_journal.json'), 'utf8')) as { entries: unknown[] }).entries.length;
  const applied = () => {
    try {
      return (sqlite.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number }).n;
    } catch {
      return 0;
    }
  };
  for (const started = Date.now(); applied() < expected; await sleep(500)) {
    if (Date.now() - started > WAIT_MS) throw new Error('The database is not migrated yet. Start the game server first: it migrates the database on boot.');
  }
}
