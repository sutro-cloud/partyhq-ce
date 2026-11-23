import { eq } from 'drizzle-orm';
import type { Db } from './client.ts';
import { kv } from './schema.ts';

export function kvGet(db: Db, key: string): unknown {
  return db.select().from(kv).where(eq(kv.key, key)).get()?.value;
}

export function kvSet(db: Db, key: string, value: unknown): void {
  db.insert(kv).values({ key, value }).onConflictDoUpdate({ target: kv.key, set: { value } }).run();
}

export function kvDelete(db: Db, key: string): void {
  db.delete(kv).where(eq(kv.key, key)).run();
}
