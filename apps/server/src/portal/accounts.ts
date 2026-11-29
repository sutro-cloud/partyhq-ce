import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { accounts, accountSessions, hashPassword, players, rooms, type Db } from '@playgiving/db';
import { AI_MODEL_DEFAULTS, msg, type Account, type AiModelKey, type AiSettings, type AiSettingsBody } from '@playgiving/shared';
import { and, count, eq, gt, isNull, lte } from 'drizzle-orm';
import { accountAi } from '../ai.ts';
import { HttpError } from '../http-error.ts';
import type { Secrets } from '../secrets.ts';

export const SESSION_COOKIE = 'pg_admin_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type AccountRow = typeof accounts.$inferSelect;
export const toAccount = (row: AccountRow): Account => ({ id: row.id, name: row.name, username: row.username });

export const accountCount = (db: Db): number => db.select({ n: count() }).from(accounts).get()?.n ?? 0;

type NewAccount = { name: string; username: string; password: string };

/**
 * Makes an account. With `first`, only while there is none yet, checked inside the same transaction as the insert, so
 * two people opening a fresh install at once can't both become its admin; the first account also takes every room
 * without an owner, and the host players there with its username.
 */
export async function createAccount(db: Db, { name, username, password }: NewAccount, { first }: { first: boolean }, now = Date.now()): Promise<AccountRow> {
  const passwordHash = await hashPassword(password);
  try {
    return db.transaction((tx) => {
      if (first && (tx.select({ n: count() }).from(accounts).get()?.n ?? 0) > 0) throw new HttpError(409, msg('adminAlreadySetUp'));
      const account = tx.insert(accounts).values({ id: randomUUID(), username, name, passwordHash, lastLoginAt: now }).returning().get();
      if (first) {
        const orphans = tx.select({ id: rooms.id }).from(rooms).where(isNull(rooms.ownerAccountId)).all();
        for (const room of orphans) {
          tx.update(rooms).set({ ownerAccountId: account.id }).where(eq(rooms.id, room.id)).run();
          tx.update(players)
            .set({ accountId: account.id })
            .where(and(eq(players.roomId, room.id), eq(players.username, username), eq(players.role, 'admin')))
            .run();
        }
      }
      return account;
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') throw new HttpError(409, msg('adminUsernameTaken'));
    throw error;
  }
}

export const accountByUsername = (db: Db, username: string): AccountRow | null =>
  db.select().from(accounts).where(eq(accounts.username, username)).get() ?? null;

/**
 * Gives an account a new password and signs it out everywhere. For a forgotten password: there is no email to send a
 * reset link to, so whoever runs the server does it (`just set-password`).
 */
export async function resetPassword(db: Db, username: string, password: string): Promise<AccountRow> {
  const account = accountByUsername(db, username);
  if (!account) throw new Error(`No admin account is called ${username}.`);
  const passwordHash = await hashPassword(password);
  db.transaction((tx) => {
    tx.update(accounts).set({ passwordHash }).where(eq(accounts.id, account.id)).run();
    tx.delete(accountSessions).where(eq(accountSessions.accountId, account.id)).run();
  });
  return account;
}

const last4 = (key: string | null) => (key ? key.slice(-4) : null);

/** The account's AI settings as the portal shows them: never a whole key. */
export function aiSettings(db: Db, secrets: Secrets, accountId: string): AiSettings {
  const { keys, models } = accountAi(db, secrets, accountId);
  return { openai: { set: keys.openai !== null, last4: last4(keys.openai) }, gemini: { set: keys.gemini !== null, last4: last4(keys.gemini) }, models };
}

/** Seals new keys, removes the ones set to null, and keeps only the models that differ from the defaults. */
export function saveAiSettings(db: Db, secrets: Secrets, account: AccountRow, body: AiSettingsBody): void {
  const sealed = (key: string | null | undefined) => (key === undefined ? undefined : key === null ? null : secrets.seal(key));
  const models = { ...account.aiModels };
  for (const [feature, model] of Object.entries(body.models ?? {}) as [AiModelKey, string | null][]) {
    if (model === null || model === AI_MODEL_DEFAULTS[feature]) delete models[feature];
    else models[feature] = model;
  }
  db.update(accounts)
    .set({ openaiApiKey: sealed(body.openai), geminiApiKey: sealed(body.gemini), aiModels: models })
    .where(eq(accounts.id, account.id))
    .run();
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
