import { accounts, openDb, roomByName, rooms } from '@playgiving/db';
import { RoomName } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import { loadAdminConfig } from './config.ts';

/**
 * Gives a room to an account, so it shows up in their admin site. For rooms made before the admin
 * service existed, like the .env host's. Usage: `just assign-room <room> <email>`.
 */
const [roomArg, emailArg] = process.argv.slice(2);
if (!roomArg || !emailArg) {
  console.error('Usage: just assign-room <room> <email>');
  process.exit(1);
}

const config = loadAdminConfig(false);
const { db, close } = await openDb(config.dataDir, { waitForGame: true });
try {
  const room = roomByName(db, RoomName.parse(roomArg));
  const account = db.select().from(accounts).where(eq(accounts.email, emailArg.trim().toLowerCase())).get();
  if (!room) throw new Error(`No room named "${roomArg}".`);
  if (!account) throw new Error(`No account for ${emailArg}. Sign in to the admin site with it once, then run this again.`);
  db.update(rooms).set({ ownerAccountId: account.id }).where(eq(rooms.id, room.id)).run();
  console.log(`${room.name} now belongs to ${account.email}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  close();
}
