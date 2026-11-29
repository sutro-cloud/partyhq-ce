import type { Translate } from './translation/translator.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildPath, buildQuery, type PathParams, type RouteBody, type RouteDef } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { buildApp } from './app.ts';
import type { DrawLogo, GenerateAvatar } from './avatar/providers.ts';
import type { MakeAi } from './ai.ts';
import type { DownloadVideo } from './games/downloads.ts';
import type { DownloadAudio } from './media/songAudio.ts';
import type { Speak } from './media/speech.ts';
import type { VideoMaker } from './superCelebrations/omni.ts';
import { createSession, SESSION_COOKIE } from './auth/sessions.ts';
import { parseConfig } from './config.ts';
import { ensureRoom, hashPin, openDb, players } from '@playgiving/db';
import { randomUUID } from 'node:crypto';

type RequestOptions<R extends RouteDef> = {
  cookie?: string;
  params?: PathParams<R['path']>;
  /** JSON body, or a File for multipart routes. */
  body?: RouteBody<R> | Record<string, unknown>;
  query?: Record<string, string | undefined>;
  headers?: Record<string, string>;
};

const [TEST_ROOM, TEST_HOST, TEST_PIN] = ['rc2026', 'host', '1234'];

export async function startTestApp(
  options: {
    generateAvatar?: GenerateAvatar | null;
    drawLogo?: DrawLogo | null;
    downloadVideo?: DownloadVideo | null;
    downloadAudio?: DownloadAudio | null;
    speak?: Speak | null;
    makeVideo?: VideoMaker | null;
    translate?: Translate | null;
    /** Replaces the fakes above, for tests about which keys turn which features on. */
    makeAi?: MakeAi;
    env?: Record<string, string>;
  } = {},
) {
  const dir = mkdtempSync(path.join(tmpdir(), 'playgiving-test-'));
  const config = parseConfig({ DATA_DIR: dir, ...options.env });
  const { db, close } = await openDb(config.dataDir);
  const app = await buildApp({
    config,
    db,
    // Every room gets the fakes, whatever its owner's keys: the tests of each feature don't need an account.
    makeAi:
      options.makeAi ??
      (() => ({
        generateAvatar: options.generateAvatar ?? null,
        drawLogo: options.drawLogo ?? null,
        speaker: options.speak ? { voice: 'test/voice', speak: options.speak } : null,
        voice: 'test/voice',
        translate: options.translate ?? null,
        makeVideo: options.makeVideo ?? null,
      })),
    downloadVideo: options.downloadVideo ?? null,
    downloadAudio: options.downloadAudio ?? null,
    webDist: null,
    logger: false,
  });
  await app.ready();

  /** Calls a route from the shared table the way the web client does. */
  async function call<R extends RouteDef>(route: R, { cookie, params, body, query, headers: extra }: RequestOptions<R> = {}) {
    const headers: Record<string, string> = { ...extra, ...(cookie ? { cookie } : {}) };
    let payload: string | Buffer | undefined;
    if (body instanceof Blob) {
      const form = new FormData();
      form.set('file', body, body instanceof File ? body.name : 'upload');
      const encoded = new Response(form);
      headers['content-type'] = encoded.headers.get('content-type') ?? '';
      payload = Buffer.from(await encoded.arrayBuffer());
    } else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const response = await app.inject({
      method: route.method,
      url: buildPath(route.path, (params ?? {}) as PathParams<R['path']>) + buildQuery(query),
      headers,
      payload,
    });
    return {
      status: response.statusCode,
      body: response.body ? (JSON.parse(response.body) as any) : undefined,
      headers: response.headers,
      raw: response.rawPayload,
    };
  }

  const roomId = ensureRoom(db, TEST_ROOM);
  db.insert(players)
    .values({ id: randomUUID(), roomId, name: 'Host', username: TEST_HOST, pinHash: await hashPin(TEST_PIN), role: 'admin' })
    .run();

  /** Logs in a player of the test room, or of `room` when given. */
  const cookieFor = (username: string, room = roomId) => {
    const row = db
      .select()
      .from(players)
      .where(and(eq(players.roomId, room), eq(players.username, username)))
      .get();
    if (!row) throw new Error(`No such player: ${username}`);
    return `${SESSION_COOKIE}=${createSession(db, row.id)}`;
  };

  return {
    app,
    db,
    config,
    /** The room every test starts with; its host is `host`, PIN 1234. */
    roomId,
    call,
    hostCookie: () => cookieFor(TEST_HOST),
    cookieFor,
    async stop() {
      await app.close();
      close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;

export const file = (name: string, type: string, content: string | Uint8Array = 'data') => new File([content], name, { type });

/** A server with no AI anywhere, for tests that build a second app on the same database. */
export const noAi: MakeAi = () => ({ generateAvatar: null, drawLogo: null, speaker: null, voice: 'test/voice', translate: null, makeVideo: null });
