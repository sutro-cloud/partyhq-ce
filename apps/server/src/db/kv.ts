import { and, eq } from 'drizzle-orm';
import type { Db } from './client.ts';
import { kv } from './schema.ts';

const at = (roomId: string, key: string) => and(eq(kv.roomId, roomId), eq(kv.key, key));

export function kvGet(db: Db, roomId: string, key: string): unknown {
  return db.select().from(kv).where(at(roomId, key)).get()?.value;
}

export function kvSet(db: Db, roomId: string, key: string, value: unknown): void {
  db.insert(kv)
    .values({ roomId, key, value })
    .onConflictDoUpdate({ target: [kv.roomId, kv.key], set: { value } })
    .run();
}

export function kvDelete(db: Db, roomId: string, key: string): void {
  db.delete(kv).where(at(roomId, key)).run();
}
