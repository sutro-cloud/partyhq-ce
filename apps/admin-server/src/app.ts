import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { createLaunchToken, hashPassword, verifyPassword, type Db } from '@playgiving/db';
import { adminRoutes, msg } from '@playgiving/shared';
import Fastify, { type FastifyReply } from 'fastify';
import {
  createAccountSession,
  createPasswordAccount,
  endAccountSession,
  passwordAccount,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  toAccount,
  setHostProfile,
  touchLogin,
  upsertAccount,
} from './accounts.ts';
import { emailAllowed, REPO_ROOT, type AdminConfig } from './config.ts';
import { googleSignIn, SignInError, type Pending } from './google.ts';
import { createHandle } from './http.ts';
import { HttpError, renderFor } from './http-error.ts';
import { createRoom, deleteRoom, hostOf, listRooms, nameProblem, renameRoom, roomSummary, setHostPin } from './rooms.ts';

export type BuildAdminAppOptions = {
  config: AdminConfig;
  db: Db;
  /** Reaches Google's token endpoint; tests pass a fake. */
  fetch?: typeof globalThis.fetch;
  /** The built admin site to serve at `/`. Defaults to apps/admin-web/dist when it exists. */
  webDist?: string | null;
  logger?: boolean;
};

const OK = { ok: true } as const;
// Checked when the email is unknown, so a miss takes as long as a wrong password.
const decoyHash = hashPassword('not-a-real-password');
const PENDING_COOKIE = 'pg_admin_signin';
const CALLBACK_PATH = '/api/auth/google/callback';

/** Why a sign-in came back without one, as the `?signin=` the sign-in page explains. */
export type SignInProblem = 'unconfigured' | 'cancelled' | 'failed' | 'not-allowed';

export async function buildAdminApp({ config, db, fetch, webDist, logger = true }: BuildAdminAppOptions) {
  const app = Fastify({ logger: logger ? { level: 'warn' } : false });
  const defaultDist = path.join(REPO_ROOT, 'apps/admin-web/dist');
  const webRoot = webDist === undefined ? (existsSync(defaultDist) ? defaultDist : null) : webDist;
  const secure = config.serviceUrl.startsWith('https://');
  const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure } as const;

  app.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    if (error instanceof HttpError) return reply.code(error.status).send({ error: renderFor(req, error.msg), code: error.msg.key });
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) return reply.code(status).send({ error: renderFor(req, msg('invalidRequest')), code: 'invalidRequest' });
    req.log.error(error);
    return reply.code(500).send({ error: renderFor(req, msg('serverError')), code: 'serverError' });
  });

  await app.register(fastifyCookie);
  await app.register(fastifyRateLimit, { global: false });
  if (webRoot) await app.register(fastifyStatic, { root: webRoot, prefix: '/', cacheControl: false });

  const startSession = (reply: FastifyReply, accountId: string) =>
    reply.setCookie(SESSION_COOKIE, createAccountSession(db, accountId), { ...cookieOptions, maxAge: SESSION_TTL_MS / 1000 });

  const google = config.google && googleSignIn({ ...config.google, redirectUri: `${config.serviceUrl}${CALLBACK_PATH}`, fetch });
  const backToSignIn = (reply: FastifyReply, problem: SignInProblem) => reply.redirect(`/?signin=${problem}`);
  const signInLimit = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

  app.get('/api/auth/google', signInLimit, (_req, reply) => {
    if (!google) return backToSignIn(reply, 'unconfigured');
    const { pending, url } = google.start();
    reply.setCookie(PENDING_COOKIE, Buffer.from(JSON.stringify(pending)).toString('base64url'), { ...cookieOptions, path: CALLBACK_PATH, maxAge: 600 });
    return reply.redirect(url);
  });

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(CALLBACK_PATH, signInLimit, async (req, reply) => {
    const raw = req.cookies[PENDING_COOKIE];
    reply.clearCookie(PENDING_COOKIE, { path: CALLBACK_PATH });
    if (!google) return backToSignIn(reply, 'unconfigured');
    if (req.query.error) return backToSignIn(reply, 'cancelled');
    let pending: Pending | null = null;
    try {
      pending = raw ? (JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Pending) : null;
    } catch {
      pending = null;
    }
    if (!pending || !req.query.code || req.query.state !== pending.state) return backToSignIn(reply, 'failed');

    let profile;
    try {
      profile = await google.finish(req.query.code, pending);
    } catch (error) {
      if (!(error instanceof SignInError)) req.log.error(error);
      return backToSignIn(reply, 'failed');
    }
    if (!profile.emailVerified || !emailAllowed(config.allowedEmails, profile.email)) return backToSignIn(reply, 'not-allowed');

    startSession(reply, upsertAccount(db, profile).id);
    return reply.redirect('/');
  });

  const handle = createHandle(app, db, (account) => account.passwordHash === null || config.passwordAuth);

  handle(adminRoutes.health, () => OK);
  handle(adminRoutes.me, ({ account }) => ({
    account: account && toAccount(account),
    googleReady: google !== null,
    passwordAuth: config.passwordAuth,
    playUrl: config.playUrl,
  }));

  const passwordsOff = () => new HttpError(403, msg('adminPasswordsOff'));
  handle(
    adminRoutes.signUp,
    async ({ body, reply }) => {
      if (!config.passwordAuth) throw passwordsOff();
      if (!emailAllowed(config.allowedEmails, body.email)) throw new HttpError(403, msg('adminNotOnGuestList'));
      const account = await createPasswordAccount(db, body);
      startSession(reply, account.id);
      return { account: toAccount(account) };
    },
    { rateLimit: { max: 10, timeWindow: '1 minute' } },
  );
  handle(
    adminRoutes.signIn,
    async ({ body, reply }) => {
      if (!config.passwordAuth) throw passwordsOff();
      const account = passwordAccount(db, body.email);
      const valid = await verifyPassword(body.password, account?.passwordHash ?? (await decoyHash));
      // One message for every miss, so a guess cannot tell an unknown email from a wrong password.
      if (!account || !valid || !emailAllowed(config.allowedEmails, account.email)) throw new HttpError(401, msg('adminWrongCredentials'));
      touchLogin(db, account.id);
      startSession(reply, account.id);
      return { account: toAccount(account) };
    },
    { rateLimit: { max: 10, timeWindow: '1 minute' } },
  );
  handle(adminRoutes.setHostProfile, ({ account, body }) => ({ account: toAccount(setHostProfile(db, account, body)) }));
  handle(adminRoutes.logout, ({ req, reply }) => {
    const token = req.cookies[SESSION_COOKIE];
    if (token) endAccountSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return OK;
  });

  handle(adminRoutes.listRooms, ({ account }) => listRooms(db, account.id));
  handle(adminRoutes.checkRoomName, ({ req, body }) => {
    const problem = nameProblem(db, body.name.trim().toLowerCase());
    return { available: problem === null, reason: problem && renderFor(req, problem) };
  });
  handle(adminRoutes.createRoom, async ({ account, body }) => roomSummary(db, await createRoom(db, account, body), account.id));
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
    return { url: `${config.playUrl}/launch?to=${body.to}#${createLaunchToken(db, host.id)}` };
  });

  app.setNotFoundHandler(async (req, reply) => {
    const wantsPage = webRoot && req.method === 'GET' && !req.url.startsWith('/api');
    if (!wantsPage) return reply.code(404).send({ error: renderFor(req, msg('adminNotFound')), code: 'adminNotFound' });
    return reply
      .type('text/html')
      .header('cache-control', 'no-cache')
      .send(await readFile(path.join(webRoot, 'index.html')));
  });

  return app;
}
