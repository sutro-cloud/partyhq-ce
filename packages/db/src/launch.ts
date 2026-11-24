import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, lte } from 'drizzle-orm';
import type { Db } from './client.ts';
import { launchTokens, players, rooms } from './schema.ts';

export const LAUNCH_TTL_MS = 60_000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** A pass that signs one browser into the room as `playerId`. Only its hash is stored. */
export function createLaunchToken(db: Db, playerId: string, now = Date.now()): string {
  const token = randomBytes(32).toString('base64url');
  db.delete(launchTokens).where(lte(launchTokens.expiresAt, now)).run();
  db.insert(launchTokens)
    .values({ tokenHash: hashToken(token), playerId, expiresAt: now + LAUNCH_TTL_MS })
    .run();
  return token;
}

/** The player a live pass is for, spending the pass. Null if it is unknown, used, expired, or its room is deleted. */
export function consumeLaunchToken(db: Db, token: string, now = Date.now()): string | null {
  return db.transaction((tx) => {
    const tokenHash = hashToken(token);
    const row = tx
      .select({ playerId: launchTokens.playerId })
      .from(launchTokens)
      .innerJoin(players, eq(players.id, launchTokens.playerId))
      .innerJoin(rooms, eq(rooms.id, players.roomId))
      .where(and(eq(launchTokens.tokenHash, tokenHash), gt(launchTokens.expiresAt, now), isNull(rooms.deletedAt)))
      .get();
    tx.delete(launchTokens).where(eq(launchTokens.tokenHash, tokenHash)).run();
    return row?.playerId ?? null;
  });
}
