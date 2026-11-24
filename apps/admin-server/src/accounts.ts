import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { accounts, accountSessions, hashPassword, type Db } from '@playgiving/db';
import type { Account } from '@playgiving/shared';
import { and, eq, gt, isNotNull, lte } from 'drizzle-orm';
import type { GoogleProfile } from './google.ts';
import { HttpError } from './http-error.ts';

export const SESSION_COOKIE = 'pg_admin_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

type AccountRow = typeof accounts.$inferSelect;
export const toAccount = (row: AccountRow): Account => ({ id: row.id, email: row.email, name: row.name, username: row.username, pictureUrl: row.pictureUrl });

/**
 * The account for this Google person, made on their first sign-in and refreshed on every one after.
 * Google's name is only a starting point: the display name belongs to the host once made.
 */
export function upsertAccount(db: Db, profile: GoogleProfile, now = Date.now()): AccountRow {
  const fields = { email: profile.email, pictureUrl: profile.picture, lastLoginAt: now };
  return db
    .insert(accounts)
    .values({ id: randomUUID(), googleSub: profile.sub, name: profile.name, ...fields })
    .onConflictDoUpdate({ target: accounts.googleSub, set: fields })
    .returning()
    .get();
}

/** The column a failed insert or update collided on, like `username`, or null for any other error. */
function uniqueClash(error: unknown): string | null {
  const { code, message } = error as { code?: string; message?: string };
  if (code !== 'SQLITE_CONSTRAINT_UNIQUE') return null;
  return /accounts\.(\w+)/.exec(message ?? '')?.[1] ?? '';
}

const USERNAME_TAKEN = 'That username is taken. Try another.';

/** Makes an email-and-password account. The email is not verified: nothing proves the person owns it. */
export async function createPasswordAccount(db: Db, { email, password }: { email: string; password: string }, now = Date.now()): Promise<AccountRow> {
  const passwordHash = await hashPassword(password);
  try {
    return db.insert(accounts).values({ id: randomUUID(), passwordHash, email, lastLoginAt: now }).returning().get();
  } catch (error) {
    if (uniqueClash(error) !== null) throw new HttpError(409, 'There is already an account with that email. Sign in instead.');
    throw error;
  }
}

/** Sets who the account is in its rooms. Only once: the host players already made carry the username. */
export function setHostProfile(db: Db, account: AccountRow, { name, username }: { name: string; username: string }): AccountRow {
  if (account.username) throw new HttpError(409, `Your username is already ${account.username}.`);
  try {
    return db.update(accounts).set({ name, username }).where(eq(accounts.id, account.id)).returning().get()!;
  } catch (error) {
    if (uniqueClash(error) === 'username') throw new HttpError(409, USERNAME_TAKEN);
    throw error;
  }
}

export const passwordAccount = (db: Db, email: string): AccountRow | null =>
  db
    .select()
    .from(accounts)
    .where(and(eq(accounts.email, email), isNotNull(accounts.passwordHash)))
    .get() ?? null;

/**
 * Gives a password account a new password and signs it out everywhere. For a forgotten password:
 * there is no email to send a reset link to, so whoever runs the server does it (`just set-password`).
 */
export async function resetPassword(db: Db, email: string, password: string): Promise<AccountRow> {
  const account = passwordAccount(db, email);
  if (!account) {
    const google = db.select({ id: accounts.id }).from(accounts).where(eq(accounts.email, email)).get();
    throw new Error(google ? `${email} signs in with Google, so it has no password to change.` : `No account signs in with ${email} and a password.`);
  }
  const passwordHash = await hashPassword(password);
  db.transaction((tx) => {
    tx.update(accounts).set({ passwordHash }).where(eq(accounts.id, account.id)).run();
    tx.delete(accountSessions).where(eq(accountSessions.accountId, account.id)).run();
  });
  return account;
}

export function touchLogin(db: Db, accountId: string, now = Date.now()): void {
  db.update(accounts).set({ lastLoginAt: now }).where(eq(accounts.id, accountId)).run();
}

export function createAccountSession(db: Db, accountId: string, now = Date.now()): string {
  const token = randomBytes(32).toString('base64url');
  db.delete(accountSessions).where(lte(accountSessions.expiresAt, now)).run();
  db.insert(accountSessions)
    .values({ tokenHash: hashToken(token), accountId, expiresAt: now + SESSION_TTL_MS })
    .run();
  return token;
}

export function accountForSession(db: Db, token: string | undefined, now = Date.now()): AccountRow | null {
  if (!token) return null;
  const row = db
    .select({ account: accounts })
    .from(accountSessions)
    .innerJoin(accounts, eq(accounts.id, accountSessions.accountId))
    .where(and(eq(accountSessions.tokenHash, hashToken(token)), gt(accountSessions.expiresAt, now)))
    .get();
  return row?.account ?? null;
}

export function endAccountSession(db: Db, token: string): void {
  db.delete(accountSessions)
    .where(eq(accountSessions.tokenHash, hashToken(token)))
    .run();
}
