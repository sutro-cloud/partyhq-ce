import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from './client.ts';
import { rooms } from './schema.ts';

/** The room people log into by this name. A room the admin service deleted is gone already, even before its files are. */
export const roomByName = (db: Db, name: string) =>
  db
    .select()
    .from(rooms)
    .where(and(eq(rooms.name, name), isNull(rooms.deletedAt)))
    .get() ?? null;

/** The name people type to log into this room. */
export const roomNameById = (db: Db, id: string): string | null => db.select({ name: rooms.name }).from(rooms).where(eq(rooms.id, id)).get()?.name ?? null;

/** The room with this name, made if it does not exist yet. Returns its id. */
export function ensureRoom(db: Db, name: string): string {
  const existing = roomByName(db, name);
  if (existing) return existing.id;
  return db.insert(rooms).values({ id: randomUUID(), name }).returning().get().id;
}
