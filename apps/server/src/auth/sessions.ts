import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lte } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import type { PlayerRow } from '../db/mappers.ts';
import { players, sessions } from '../db/schema.ts';

export const SESSION_COOKIE = 'pg_session';
export const SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function createSession(db: Db, playerId: string, now = Date.now()): string {
  const token = randomBytes(32).toString('base64url');
  db.insert(sessions).values({ tokenHash: hashToken(token), playerId, expiresAt: now + SESSION_TTL_MS }).run();
  return token;
}

export function playerForSession(db: Db, token: string | undefined, now = Date.now()): PlayerRow | null {
  if (!token) return null;
  const row = db
    .select({ player: players })
    .from(sessions)
    .innerJoin(players, eq(players.id, sessions.playerId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .get();
  return row?.player ?? null;
}

export function endSession(db: Db, token: string): void {
  db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token))).run();
}

export function endPlayerSessions(db: Db, playerId: string): void {
  db.delete(sessions).where(eq(sessions.playerId, playerId)).run();
}

export function pruneExpiredSessions(db: Db, now = Date.now()): void {
  db.delete(sessions).where(lte(sessions.expiresAt, now)).run();
}
