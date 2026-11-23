import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildPath, type PathParams, type RouteBody, type RouteDef } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { buildApp } from './app.ts';
import type { AvatarProvider, DrawLogo } from './avatar/providers.ts';
import type { DownloadVideo } from './games/downloads.ts';
import type { DownloadAudio } from './media/songAudio.ts';
import type { Speak } from './media/speech.ts';
import { createSession, SESSION_COOKIE } from './auth/sessions.ts';
import { parseConfig } from './config.ts';
import { openDb } from './db/client.ts';
import { players } from './db/schema.ts';
import { ensureRoom } from './rooms/store.ts';

type RequestOptions<R extends RouteDef> = {
  cookie?: string;
  params?: PathParams<R['path']>;
  /** JSON body, or a File for multipart routes. */
  body?: RouteBody<R> | Record<string, unknown>;
};

export async function startTestApp(
  options: {
    avatarProvider?: AvatarProvider | null;
    drawLogo?: DrawLogo | null;
    downloadVideo?: DownloadVideo | null;
    downloadAudio?: DownloadAudio | null;
    speak?: Speak | null;
    env?: Record<string, string>;
  } = {},
) {
  const dir = mkdtempSync(path.join(tmpdir(), 'playgiving-test-'));
  const config = parseConfig({ ADMIN_PIN: '1234', DATA_DIR: dir, ...options.env });
  const { db, close } = openDb(config.dataDir);
  const app = await buildApp({
    config,
    db,
    avatarProvider: options.avatarProvider ?? null,
    drawLogo: options.drawLogo ?? null,
    downloadVideo: options.downloadVideo ?? null,
    downloadAudio: options.downloadAudio ?? null,
    speak: options.speak ?? null,
    webDist: null,
    logger: false,
  });
  await app.ready();

  /** Calls a route from the shared table the way the web client does. */
  async function call<R extends RouteDef>(route: R, { cookie, params, body }: RequestOptions<R> = {}) {
    const headers: Record<string, string> = cookie ? { cookie } : {};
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
      url: buildPath(route.path, (params ?? {}) as PathParams<R['path']>),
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

  const roomId = ensureRoom(db, config.admin.room);

  /** Logs in a player of the .env host's room, or of `room` when given. */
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
    /** The .env host's room. */
    roomId,
    call,
    hostCookie: () => cookieFor(config.admin.username),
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
