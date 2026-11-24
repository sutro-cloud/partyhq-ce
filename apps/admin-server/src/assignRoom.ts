import { accounts, openDb, players, roomByName, rooms } from '@playgiving/db';
import { RoomName } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { loadAdminConfig } from './config.ts';

/**
 * Gives a room to an account, so it shows up in their admin site. For rooms made before the admin
 * service existed, like the .env host's. The room's host player with the account's username becomes
 * theirs too, so "Open room" signs in as them. Usage: `just assign-room <room> <email>`.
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

  const host = account.username
    ? db
        .update(players)
        .set({ accountId: account.id })
        .where(and(eq(players.roomId, room.id), eq(players.username, account.username), eq(players.role, 'admin')))
        .returning()
        .get()
    : undefined;
  if (host) console.log(`${host.username} is their host player there.`);
  else if (account.username) console.log(`${room.name} has no host named ${account.username}, so "Open room" signs in as its first host.`);
  else console.log(`${account.email} has no username yet. Pick one on the admin site, then run this again to link their host player.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  close();
}
