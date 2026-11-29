import { createLaunchToken, rooms, verifyPassword, hashPassword, type Db } from '@playgiving/db';
import { adminRoutes, msg } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { Config } from '../config.ts';
import { OK } from '../http.ts';
import { HttpError, renderFor } from '../http-error.ts';
import type { Secrets } from '../secrets.ts';
import {
  accountByUsername,
  accountCount,
  aiSettings,
  createAccount,
  createAccountSession,
  endAccountSession,
  saveAiSettings,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  toAccount,
  touchLogin,
  type AccountRow,
} from './accounts.ts';
import { createPortalHandle } from './http.ts';
import { DEMO_PIN, demoRoomName, fillDemoRoom } from './demo.ts';
import { createRoom, deleteRoom, hostOf, listRooms, nameProblem, renameRoom, roomSummary, setHostPin } from './rooms.ts';

// Checked when the username is unknown, so a miss takes as long as a wrong password.
const decoyHash = hashPassword('not-a-real-password');
const AUTH_LIMIT = { rateLimit: { max: 10, timeWindow: '1 minute' } };

/**
 * The admin portal at `/admin`: the first-run setup, sign-in, the account's AI keys and models, and its rooms.
 * `onAiChanged` hears the rooms whose AI just changed, so their features catch up and their screens refresh.
 */
export function registerPortalRoutes(
  app: FastifyInstance,
  { db, config, secrets, onAiChanged }: { db: Db; config: Config; secrets: Secrets; onAiChanged: (roomIds: string[]) => void },
): void {
  const handle = createPortalHandle(app, db);
  const cookie = { path: '/', httpOnly: true, sameSite: 'lax', secure: config.secureCookies, maxAge: SESSION_TTL_MS / 1000 } as const;
  const signInAs = (reply: FastifyReply, account: AccountRow) => {
    reply.setCookie(SESSION_COOKIE, createAccountSession(db, account.id), cookie);
    return { account: toAccount(account) };
  };
  const signUpOpen = () => config.allowMultipleAdmins && accountCount(db) > 0;

  handle(adminRoutes.me, ({ account }) => ({ account: account && toAccount(account), needsSetup: accountCount(db) === 0, signUpOpen: signUpOpen() }));

  handle(
    adminRoutes.setup,
    async ({ body, reply }) => {
      const account = await createAccount(db, body, { first: true });
      if (body.openai || body.gemini) saveAiSettings(db, secrets, account, { openai: body.openai, gemini: body.gemini });
      onAiChanged(ownedRooms(db, account.id));
      return signInAs(reply, account);
    },
    AUTH_LIMIT,
  );
  handle(
    adminRoutes.signUp,
    async ({ body, reply }) => {
      if (!signUpOpen()) throw new HttpError(403, msg('adminSignUpClosed'));
      return signInAs(reply, await createAccount(db, body, { first: false }));
    },
    AUTH_LIMIT,
  );
  handle(
    adminRoutes.signIn,
    async ({ body, reply }) => {
      const account = accountByUsername(db, body.username);
      const valid = await verifyPassword(body.password, account?.passwordHash ?? (await decoyHash));
      // One message for every miss, so a guess cannot tell an unknown username from a wrong password.
      if (!account || !valid) throw new HttpError(401, msg('adminWrongCredentials'));
      touchLogin(db, account.id);
      return signInAs(reply, account);
    },
    AUTH_LIMIT,
  );
  handle(adminRoutes.logout, ({ req, reply }) => {
    const token = req.cookies[SESSION_COOKIE];
    if (token) endAccountSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return OK;
  });

  handle(adminRoutes.getAiSettings, ({ account }) => aiSettings(db, secrets, account.id));
  handle(adminRoutes.setAiSettings, ({ account, body }) => {
    saveAiSettings(db, secrets, account, body);
    onAiChanged(ownedRooms(db, account.id));
    return aiSettings(db, secrets, account.id);
  });

  handle(adminRoutes.serverSettings, () => ({
    customDomain: config.customDomain,
    trustProxy: config.trustProxy,
    allowMultipleAdmins: config.allowMultipleAdmins,
    secureCookies: config.secureCookies,
    secretKey: config.secretKey ? ('env' as const) : ('file' as const),
  }));

  handle(adminRoutes.listRooms, ({ account }) => listRooms(db, account.id));
  handle(adminRoutes.checkRoomName, ({ req, body }) => {
    const problem = nameProblem(db, body.name.trim().toLowerCase());
    return { available: problem === null, reason: problem && renderFor(req, problem) };
  });
  handle(adminRoutes.createRoom, async ({ account, body }) => roomSummary(db, await createRoom(db, account, body), account.id));
  handle(adminRoutes.createDemoRoom, async ({ account }) => {
    const roomId = await createRoom(db, account, { name: demoRoomName(db), hostPin: DEMO_PIN });
    const host = hostOf(db, roomId, account.id);
    try {
      if (!host) throw new Error('The new demo room has no host.');
      await fillDemoRoom(app, createLaunchToken(db, host.id));
    } catch (error) {
      // Half a demo is no use: take the room away again, and report what failed.
      deleteRoom(db, roomId);
      throw error;
    }
    return roomSummary(db, roomId, account.id);
  });
  handle(adminRoutes.getRoom, ({ account, roomId }) => roomSummary(db, roomId, account.id));
  handle(adminRoutes.renameRoom, ({ account, roomId, body }) => {
    renameRoom(db, roomId, body.name);
    return roomSummary(db, roomId, account.id);
  });
  handle(adminRoutes.setHostPin, async ({ account, roomId, body }) => {
    await setHostPin(db, roomId, account.id, body.pin);
    return OK;
  });
  handle(adminRoutes.deleteRoom, ({ roomId }) => {
    deleteRoom(db, roomId);
    return OK;
  });
  handle(adminRoutes.launchRoom, ({ account, roomId, body }) => {
    const host = hostOf(db, roomId, account.id);
    if (!host) throw new HttpError(409, msg('adminNoHostToSignInAs'));
    // The pass rides in the fragment, which browsers never send to a server or in a Referer.
    return { url: `/launch?to=${body.to}#${createLaunchToken(db, host.id)}` };
  });
}

const ownedRooms = (db: Db, accountId: string) =>
  db
    .select({ id: rooms.id })
    .from(rooms)
    .where(eq(rooms.ownerAccountId, accountId))
    .all()
    .map((room) => room.id);
