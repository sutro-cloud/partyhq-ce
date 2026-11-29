import { openDb, players, roomByName, rooms } from '@playgiving/db';
import { RoomName, Username } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { loadConfig } from './config.ts';
import { accountByUsername } from './portal/accounts.ts';

/**
 * Gives a room to an admin account, so it shows up in their portal and uses their AI keys. The room's host player
 * with the account's username becomes theirs too, so "Open room" signs in as them. Usage: `just assign-room <room> <username>`.
 */
const [roomArg, usernameArg] = process.argv.slice(2);
const username = Username.safeParse(usernameArg ?? '');
if (!roomArg || !username.success) {
  console.error('Usage: just assign-room <room> <username>');
  process.exit(1);
}

const { db, close } = await openDb(loadConfig().dataDir);
try {
  const room = roomByName(db, RoomName.parse(roomArg));
  const account = accountByUsername(db, username.data);
  if (!room) throw new Error(`No room named "${roomArg}".`);
  if (!account) throw new Error(`No admin account is called ${username.data}.`);
  db.update(rooms).set({ ownerAccountId: account.id }).where(eq(rooms.id, room.id)).run();
  console.log(`${room.name} now belongs to ${account.username}.`);
  const host = db
    .update(players)
    .set({ accountId: account.id })
    .where(and(eq(players.roomId, room.id), eq(players.username, account.username), eq(players.role, 'admin')))
    .returning()
    .get();
  console.log(
    host ? `${host.username} is their host player there.` : `${room.name} has no host named ${account.username}, so "Open room" signs in as its first host.`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  close();
}
