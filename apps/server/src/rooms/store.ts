import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { rooms } from '../db/schema.ts';

export const roomByName = (db: Db, name: string) => db.select().from(rooms).where(eq(rooms.name, name)).get() ?? null;

/** The room with this name, made if it does not exist yet. Returns its id. */
export function ensureRoom(db: Db, name: string): string {
  const existing = roomByName(db, name);
  if (existing) return existing.id;
  return db.insert(rooms).values({ id: randomUUID(), name }).returning().get().id;
}
