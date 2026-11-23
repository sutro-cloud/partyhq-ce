import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema.ts';

export type Db = BetterSQLite3Database<typeof schema>;

const MIGRATIONS = fileURLToPath(new URL('../../drizzle', import.meta.url));

export function openDb(dataDir: string): { db: Db; close: () => void } {
  mkdirSync(dataDir, { recursive: true });
  const sqlite = new Database(path.join(dataDir, 'playgiving.db'));
  sqlite.pragma('journal_mode = WAL');
  const db = drizzle(sqlite, { schema });
  // A migration that rebuilds a table drops the old one, which would cascade with foreign keys on.
  // SQLite ignores the pragma inside the migrator's transaction, so it is set around it instead.
  sqlite.pragma('foreign_keys = OFF');
  migrate(db, { migrationsFolder: MIGRATIONS });
  const broken = sqlite.pragma('foreign_key_check') as unknown[];
  if (broken.length > 0) throw new Error(`The database has ${broken.length} broken references after migrating.`);
  sqlite.pragma('foreign_keys = ON');
  return { db, close: () => sqlite.close() };
}
