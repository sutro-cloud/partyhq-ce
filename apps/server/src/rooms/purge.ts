import { galleryPhotos, games, kv, players, rooms, superCelebrations, type Db } from '@playgiving/db';
import { UPLOAD_KINDS } from '@playgiving/shared';
import { eq, isNotNull } from 'drizzle-orm';
import type { Uploads } from '../media/uploads.ts';

/** An upload's path as the database stores it, `<kind>/<uuid>.<ext>`. Shared song audio (`music/youtube-<id>.m4a`) never matches. */
const UPLOAD_PATH = new RegExp(`^(${Object.keys(UPLOAD_KINDS).join('|')})/[0-9a-f-]{36}\\.[a-z0-9]+$`);

function collectUploads(value: unknown, into: Set<string>): void {
  if (typeof value === 'string') {
    if (UPLOAD_PATH.test(value)) into.add(value);
  } else if (value && typeof value === 'object') {
    for (const inner of Object.values(value)) collectUploads(inner, into);
  }
}

/**
 * Finishes deleting the rooms the admin portal marked deleted: their uploads first, then their
 * rows (everything else cascades). Files go first so a crash midway is simply redone next time.
 * Returns the ids of the rooms it removed.
 */
export async function purgeDeletedRooms(db: Db, uploads: Uploads): Promise<string[]> {
  const doomed = db.select({ id: rooms.id }).from(rooms).where(isNotNull(rooms.deletedAt)).all();
  for (const { id } of doomed) {
    const files = new Set<string>();
    // Players, games, celebration videos, party photos, and the room's settings, theme, and avatar style all name their files somewhere in their rows.
    for (const table of [players, games, superCelebrations, galleryPhotos, kv])
      collectUploads(db.select().from(table).where(eq(table.roomId, id)).all(), files);
    await Promise.all([...files].map((file) => uploads.remove(file)));
    db.delete(rooms).where(eq(rooms.id, id)).run();
  }
  return doomed.map((room) => room.id);
}
