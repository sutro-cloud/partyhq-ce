import { randomUUID } from 'node:crypto';
import { games, hashPin, players, rooms, sessions, teams, type Db } from '@playgiving/db';
import { RESERVED_ROOM_NAMES, RoomName, type RoomSummary } from '@playgiving/shared';
import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { HttpError } from './http-error.ts';

type PlayerRow = typeof players.$inferSelect;

/** The player "Open room" signs in as: the one this account plays as, else the room's first host. */
export function hostOf(db: Db, roomId: string, accountId: string): PlayerRow | null {
  return (
    db
      .select()
      .from(players)
      .where(and(eq(players.roomId, roomId), eq(players.role, 'admin')))
      .orderBy(desc(sql`${players.accountId} = ${accountId}`), asc(players.createdAt))
      .get() ?? null
  );
}

const countOf = (db: Db, table: typeof players | typeof teams | typeof games, roomId: string) =>
  db.select({ n: count() }).from(table).where(eq(table.roomId, roomId)).get()?.n ?? 0;

export function roomSummary(db: Db, roomId: string, accountId: string): RoomSummary {
  const room = db.select().from(rooms).where(eq(rooms.id, roomId)).get();
  if (!room) throw new HttpError(404, 'Room not found.');
  const host = hostOf(db, roomId, accountId);
  const played = db
    .select({ n: count() })
    .from(games)
    .where(and(eq(games.roomId, roomId), eq(games.completed, true)))
    .get();
  return {
    id: room.id,
    name: room.name,
    createdAt: room.createdAt,
    host: host && { name: host.name, username: host.username },
    counts: { players: countOf(db, players, roomId), teams: countOf(db, teams, roomId), games: countOf(db, games, roomId), gamesPlayed: played?.n ?? 0 },
  };
}

/** The account's rooms, newest first. Deleted ones are hidden while the game server removes them. */
export function listRooms(db: Db, accountId: string): RoomSummary[] {
  return db
    .select({ id: rooms.id })
    .from(rooms)
    .where(and(eq(rooms.ownerAccountId, accountId), isNull(rooms.deletedAt)))
    .orderBy(desc(rooms.createdAt))
    .all()
    .map(({ id }) => roomSummary(db, id, accountId));
}

/** Whether a room can take this name. Rooms being deleted still hold theirs for a few seconds. */
export function nameProblem(db: Db, name: string, exceptRoomId?: string): string | null {
  const parsed = RoomName.safeParse(name);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'That name will not work.';
  if (RESERVED_ROOM_NAMES.includes(parsed.data)) return 'That name is reserved. Try another.';
  const taken = db.select({ id: rooms.id }).from(rooms).where(eq(rooms.name, parsed.data)).get();
  return taken && taken.id !== exceptRoomId ? 'That room name is taken. Try another.' : null;
}

function assertName(db: Db, name: string, exceptRoomId?: string): void {
  const problem = nameProblem(db, name, exceptRoomId);
  if (problem) throw new HttpError(409, problem);
}

const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE';

/** Makes a room and its host player, who is the account's display name and username. */
export async function createRoom(
  db: Db,
  { id: accountId, name: hostName, username }: { id: string; name: string | null; username: string | null },
  { name, hostPin }: { name: string; hostPin: string },
): Promise<string> {
  if (!username || !hostName) throw new HttpError(409, 'Set your display name and username first.');
  assertName(db, name);
  const pinHash = await hashPin(hostPin);
  const roomId = randomUUID();
  try {
    db.transaction((tx) => {
      tx.insert(rooms).values({ id: roomId, name, ownerAccountId: accountId }).run();
      tx.insert(players).values({ id: randomUUID(), roomId, name: hostName, username, pinHash, role: 'admin', accountId }).run();
    });
  } catch (error) {
    // Someone took the name between the check and the insert.
    if (isUniqueViolation(error)) throw new HttpError(409, 'That room name is taken. Try another.');
    throw error;
  }
  return roomId;
}

export function renameRoom(db: Db, roomId: string, name: string): void {
  assertName(db, name, roomId);
  try {
    db.update(rooms).set({ name }).where(eq(rooms.id, roomId)).run();
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, 'That room name is taken. Try another.');
    throw error;
  }
}

/** Changes the host's PIN and signs their phones and TV out, so only the new PIN works. */
export async function setHostPin(db: Db, roomId: string, accountId: string, pin: string): Promise<void> {
  const host = hostOf(db, roomId, accountId);
  if (!host) throw new HttpError(409, 'This room has no host to change.');
  const pinHash = await hashPin(pin);
  db.transaction((tx) => {
    tx.update(players).set({ pinHash }).where(eq(players.id, host.id)).run();
    tx.delete(sessions).where(eq(sessions.playerId, host.id)).run();
  });
}

/** Marks the room deleted and signs everyone in it out. The game server deletes its files and rows next. */
export function deleteRoom(db: Db, roomId: string): void {
  db.transaction((tx) => {
    tx.update(rooms).set({ deletedAt: Date.now() }).where(eq(rooms.id, roomId)).run();
    tx.delete(sessions)
      .where(inArray(sessions.playerId, tx.select({ id: players.id }).from(players).where(eq(players.roomId, roomId))))
      .run();
  });
}
