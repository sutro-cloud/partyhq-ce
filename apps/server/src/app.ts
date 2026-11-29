import { existsSync } from 'node:fs';
import type { DataEntity, GameTemplate } from '@playgiving/shared';
import { loadGameTemplates } from './games/templates.ts';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyMultipart from '@fastify/multipart';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { gameOnTv, msg, NO_AI, routes, UPLOAD_KINDS } from '@playgiving/shared';
import Fastify from 'fastify';
import { registerAuthRoutes } from './auth/routes.ts';
import { pruneExpiredSessions } from './auth/sessions.ts';
import { AvatarService } from './avatar/service.ts';
import { REPO_ROOT, type Config } from './config.ts';
import { type Db, games, players } from '@playgiving/db';
import { and, eq } from 'drizzle-orm';
import type { Deps } from './deps.ts';
import { registerGalleryRoutes } from './gallery/routes.ts';
import { registerGameRoutes } from './games/routes.ts';
import { createHandle, OK } from './http.ts';
import { HttpError, renderFor } from './http-error.ts';
import { registerLiveRoutes } from './live/routes.ts';
import { LiveRooms } from './live/store.ts';
import { Uploads } from './media/uploads.ts';
import { createRealtime, type Realtime } from './realtime/socket.ts';
import { registerTranslationRoutes } from './translation/routes.ts';
import { TranslationService } from './translation/service.ts';
import { registerPlayerRoutes } from './players/routes.ts';
import { registerReactionRoutes } from './reactions/routes.ts';
import { registerResultRoutes } from './results/routes.ts';
import { purgeDeletedRooms } from './rooms/purge.ts';
import { registerSettingsRoutes } from './settings/routes.ts';
import { VideoDownloads, type DownloadVideo } from './games/downloads.ts';
import { originalOfSmall, SmallImages, smallPath } from './media/smallImages.ts';
import { SongAudioDownloads, type DownloadAudio } from './media/songAudio.ts';
import { SpeechClips } from './media/speech.ts';
import { readSettings, settingsYoutubeIds } from './settings/store.ts';
import { AppIcons } from './theme/appIcon.ts';
import { registerThemeRoutes } from './theme/routes.ts';
import { customSkyOfLogo, ThemeService } from './theme/service.ts';
import { registerTeamRoutes } from './teams/routes.ts';
import { registerTiebreakRoutes } from './tiebreaks/routes.ts';
import { registerSuperCelebrationRoutes } from './superCelebrations/routes.ts';
import { SuperCelebrationService } from './superCelebrations/service.ts';
import { aiFeaturesOf, realAi, roomAi, type MakeAi } from './ai.ts';
import { accountCount } from './portal/accounts.ts';
import { registerPortalRoutes } from './portal/routes.ts';
import { moveToSecretKey } from './moveToSecretKey.ts';
import { loadSecrets, type Secrets } from './secrets.ts';
import { sealPlainWifi } from './settings/wifi.ts';

export type BuildAppOptions = {
  config: Config;
  db: Db;
  /** Makes each room's AI clients from its owner's keys and models. Defaults to the real OpenAI and Gemini ones. */
  makeAi?: MakeAi;
  /** Seals the AI keys and Wi-Fi. Defaults to the server's key (`loadSecrets`). */
  secrets?: Secrets;
  /** Downloads Instagram videos so the remote can control them; null keeps them embedded. */
  downloadVideo?: DownloadVideo | null;
  /** Downloads a YouTube song's audio; null leaves YouTube songs on YouTube's player. */
  downloadAudio?: DownloadAudio | null;
  /** The built web app to serve at `/`. Defaults to apps/web/dist when it exists. */
  webDist?: string | null;
  /** The game library. Defaults to the files in apps/server/game-templates. */
  gameTemplates?: readonly GameTemplate[];
  logger?: boolean;
};

const PURGE_EVERY_MS = 10_000;
const BACKEND_PREFIXES = ['/api', '/uploads', '/socket.io'];
const isBackendPath = (url: string) => BACKEND_PREFIXES.some((prefix) => url === prefix || url.startsWith(`${prefix}/`) || url.startsWith(`${prefix}?`));

export async function buildApp({
  config,
  db,
  makeAi = realAi,
  secrets = loadSecrets(config.dataDir, config.secretKey),
  downloadVideo = null,
  downloadAudio = null,
  webDist,
  gameTemplates = loadGameTemplates(),
  logger = true,
}: BuildAppOptions) {
  // Behind a reverse proxy every request comes from the proxy; trusting its X-Forwarded-For gives each guest their own address.
  const app = Fastify({ logger: logger ? { level: 'warn' } : false, trustProxy: config.trustProxy.length > 0 ? config.trustProxy : false });
  const defaultDist = path.join(REPO_ROOT, 'apps/web/dist');
  const webRoot = webDist === undefined ? (existsSync(defaultDist) ? defaultDist : null) : webDist;

  // Bodiless POST/DELETE calls still arrive with a JSON content type from fetch clients.
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    try {
      done(null, body === '' ? undefined : JSON.parse(body as string));
    } catch {
      done(new HttpError(400, msg('bodyNotJson')), undefined);
    }
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    if (error instanceof HttpError) return reply.code(error.status).send({ error: renderFor(req, error.msg), code: error.msg.key });
    const status = error.statusCode ?? 500;
    // Fastify's own refusals (a malformed body, the rate limit) carry English text; the rate limit renders its own.
    if (status === 429) return reply.code(status).send({ error: error.message, code: 'tooManyAttempts' });
    if (status >= 400 && status < 500) return reply.code(status).send({ error: renderFor(req, msg('invalidRequest')), code: 'invalidRequest' });
    req.log.error(error);
    return reply.code(500).send({ error: renderFor(req, msg('serverError')), code: 'serverError' });
  });

  await app.register(fastifyCookie);
  await app.register(fastifyRateLimit, {
    global: false,
    errorResponseBuilder: (req, context) => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: renderFor(req, msg('tooManyAttempts', { wait: context.after })),
    }),
  });
  await app.register(fastifyMultipart, { limits: { fileSize: UPLOAD_KINDS.video.maxBytes, files: 1 } });

  const uploads = new Uploads(path.join(config.dataDir, 'uploads'));
  await app.register(fastifyStatic, { root: uploads.dir, prefix: '/uploads/', index: false, immutable: true, maxAge: '365d' });
  const smallImages = new SmallImages(uploads);
  // More specific than the static route above: a small picture is made on its first request.
  app.get('/uploads/small/*', async (req, reply) => {
    const original = originalOfSmall(req.url.split('?')[0]!);
    if (!original) return reply.code(404).send({ error: renderFor(req, msg('notFound')), code: 'notFound' });
    try {
      await smallImages.ensure(original);
    } catch {
      return reply.code(404).send({ error: renderFor(req, msg('notFound')), code: 'notFound' });
    }
    return reply.header('cache-control', 'public, max-age=31536000, immutable').sendFile(smallPath(original));
  });
  const appIcons = new AppIcons(uploads, (logoPath) => customSkyOfLogo(db, logoPath));
  app.get('/uploads/icon/:kind/*', async (req, reply) => {
    const { kind, '*': logoPath } = req.params as { kind: string; '*': string };
    const icon = await appIcons.get(kind, logoPath)?.catch(() => null);
    if (!icon) return reply.code(404).send({ error: renderFor(req, msg('notFound')), code: 'notFound' });
    return reply.type('image/png').header('cache-control', 'public, max-age=31536000, immutable').send(icon);
  });
  if (webRoot) {
    await app.register(fastifyStatic, {
      root: webRoot,
      prefix: '/',
      decorateReply: false,
      // The build writes .br and .gz copies of its text files; each browser gets the smallest it accepts.
      preCompressed: true,
      cacheControl: false,
      setHeaders: (res, filePath) => {
        const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
        res.header('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }

  await purgeDeletedRooms(db, uploads);
  // Moving to SECRET_KEY from the key file made on an earlier start: re-seal with it, then drop the file.
  if (config.secretKey) {
    const moved = moveToSecretKey(db, config.dataDir, secrets);
    if (moved > 0) app.log.warn(`Re-sealed ${moved} values with SECRET_KEY and deleted secret.key.`);
  }
  sealPlainWifi(db, secrets);
  /** A room's AI, from the keys of the account that owns it: looked up on every use, so a new key works at once. */
  const ai = roomAi(db, secrets, makeAi);
  const live = new LiveRooms(db);
  const sockets = createRealtime(app.server, { db, currentLive: (roomId) => live.of(roomId).snapshot() });
  /** Runs after every data change a room hears about: the one place that knows when translations or voice clips may be due. */
  let afterChange: (roomId: string, entity: DataEntity) => void = () => {};
  const realtime: Realtime = {
    ...sockets,
    changed: (roomId, entity) => {
      sockets.changed(roomId, entity);
      afterChange(roomId, entity);
    },
  };
  live.onChange((roomId, snapshot) => realtime.live(roomId, snapshot));
  app.addHook('onClose', () => realtime.close());
  // The admin portal deletes a room by marking it; this finishes the job within seconds.
  const sweep = setInterval(() => {
    purgeDeletedRooms(db, uploads)
      .then((ids) => ids.forEach((id) => (live.forget(id), realtime.closeRoom(id))))
      .catch((error: unknown) => app.log.error(error));
  }, PURGE_EVERY_MS);
  sweep.unref();
  app.addHook('onClose', () => clearInterval(sweep));

  const avatars = new AvatarService({ db, uploads, realtime, generatorFor: (roomId) => ai(roomId).generateAvatar, prompt: config.avatarPrompt });
  const themes = new ThemeService({ db, uploads, realtime, drawLogoFor: (roomId) => ai(roomId).drawLogo });
  const downloads = new VideoDownloads({ db, uploads, realtime, download: downloadVideo });
  const songAudio = new SongAudioDownloads({ uploads, realtime, download: downloadAudio });
  // A finished voice clip refreshes the games of only the rooms with a random action game that says it.
  const announceClips = (texts: string[]) => {
    const said = new Set(texts);
    const rooms = db
      .select({ roomId: games.roomId, words: games.words, decoys: games.decoys })
      .from(games)
      .where(eq(games.gameType, 'randomaction'))
      .all()
      .filter((row) => [...row.words, ...row.decoys].some((text) => said.has(text)))
      .map((row) => row.roomId);
    for (const roomId of new Set(rooms)) realtime.changed(roomId, 'games');
  };
  const speech = new SpeechClips({ uploads, onReady: announceClips });
  app.addHook('onClose', () => speech.stop());
  const translations = new TranslationService({ db, realtime: sockets, translatorFor: (roomId) => ai(roomId).translate });
  app.addHook('onClose', () => translations.stop());
  afterChange = (roomId, entity) => {
    if (entity !== 'games' && entity !== 'settings') return;
    translations.schedule(roomId);
    // A changed room language needs every action's voice clip in the new language.
    if (entity === 'settings') {
      const { language } = readSettings(db, roomId);
      const { speaker } = ai(roomId);
      for (const row of db
        .select({ words: games.words, decoys: games.decoys })
        .from(games)
        .where(and(eq(games.roomId, roomId), eq(games.gameType, 'randomaction')))
        .all()) {
        speech.ensure([...row.words, ...row.decoys], language, speaker);
      }
    }
  };
  const superCelebrations = new SuperCelebrationService({
    db,
    uploads,
    realtime,
    makerFor: (roomId) => ai(roomId).makeVideo,
    concurrency: config.videoConcurrency,
    gameOnTv: (roomId) => gameOnTv(live.of(roomId).snapshot().state),
  });
  app.addHook('onClose', () => superCelebrations.stop());
  live.onChange((roomId, { state }) => {
    if (gameOnTv(state)) superCelebrations.clearOnAir(roomId);
  });
  const deps: Deps = {
    config,
    db,
    secrets,
    ai,
    uploads,
    live,
    gameTemplates,
    realtime,
    avatars,
    themes,
    downloads,
    songAudio,
    speech,
    superCelebrations,
    translations,
    handle: createHandle(app, { db, uploads }),
  };

  deps.handle(routes.health, ({ roomId }) => ({ ...OK, ai: roomId ? aiFeaturesOf(ai(roomId)) : NO_AI, needsSetup: accountCount(db) === 0 }));
  registerPortalRoutes(app, {
    db,
    config,
    secrets,
    // New keys or models: the rooms' translations, voice clips, and waiting videos catch up, and their screens refresh.
    onAiChanged: (roomIds) => {
      for (const roomId of roomIds) realtime.changed(roomId, 'settings');
      superCelebrations.wake();
    },
  });
  registerAuthRoutes(deps);
  registerPlayerRoutes(deps);
  registerTeamRoutes(deps);
  registerGameRoutes(deps);
  registerResultRoutes(deps);
  registerTranslationRoutes(deps);
  registerTiebreakRoutes(deps);
  registerSettingsRoutes(deps);
  registerLiveRoutes(deps);
  registerReactionRoutes(deps);
  registerThemeRoutes(deps);
  registerSuperCelebrationRoutes(deps);
  registerGalleryRoutes(deps);

  app.setNotFoundHandler(async (req, reply) => {
    const wantsPage = webRoot && req.method === 'GET' && !isBackendPath(req.url);
    if (!wantsPage) return reply.code(404).send({ error: renderFor(req, msg('notFound')), code: 'notFound' });
    return reply
      .type('text/html')
      .header('cache-control', 'no-cache')
      .send(await readFile(path.join(webRoot, 'index.html')));
  });

  pruneExpiredSessions(db);
  avatars.failInterruptedJobs();
  themes.failInterrupted();
  downloads.resumeInterrupted();
  superCelebrations.resume();
  translations.resume();
  // Every random action game gets its voice clips, and every YouTube song its audio, including ones set before either existed.
  for (const row of db.select({ type: games.gameType, words: games.words, decoys: games.decoys, roomId: games.roomId }).from(games).all()) {
    if (row.type === 'randomaction') speech.ensure([...row.words, ...row.decoys], readSettings(db, row.roomId).language, ai(row.roomId).speaker);
  }
  for (const id of [
    ...db
      .select({ id: games.musicYoutubeId })
      .from(games)
      .all()
      .flatMap((g) => (g.id ? [g.id] : [])),
    ...settingsYoutubeIds(db),
  ])
    songAudio.ensure(id);
  avatars.warmAllHeads();
  smallImages.warm(
    db
      .select()
      .from(players)
      .all()
      .flatMap((p) => [p.avatarPath, p.photoPath, ...Object.values(p.reactionFaces)].filter((path): path is string => Boolean(path))),
  );
  return app;
}
