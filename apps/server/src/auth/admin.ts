import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Config } from '../config.ts';
import type { Db } from '../db/client.ts';
import { players } from '../db/schema.ts';
import { hashPin, verifyPin } from './password.ts';
import { endPlayerSessions } from './sessions.ts';

/**
 * .env owns the host's login on every boot, so a forgotten PIN is fixed by editing .env.
 * ADMIN_NAME only names a new account; after that the name belongs to the app and the seed.
 */
export async function ensureAdmin(db: Db, admin: Config['admin']): Promise<void> {
  const existing = db.select().from(players).where(eq(players.username, admin.username)).get();
  if (!existing) {
    const pinHash = await hashPin(admin.pin);
    db.insert(players).values({ id: randomUUID(), name: admin.name, username: admin.username, pinHash, role: 'admin' }).run();
    return;
  }
  const pinChanged = !(await verifyPin(admin.pin, existing.pinHash));
  const pinHash = pinChanged ? await hashPin(admin.pin) : existing.pinHash;
  db.update(players).set({ role: 'admin', pinHash }).where(eq(players.id, existing.id)).run();
  if (pinChanged) endPlayerSessions(db, existing.id);
}
