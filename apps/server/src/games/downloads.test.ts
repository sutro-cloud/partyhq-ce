import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { englishMessages, msg, renderMessage, routes } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../app.ts';
import { games } from '@playgiving/db';
import { noAi, startTestApp, type TestApp } from '../test-helpers.ts';
import type { DownloadVideo } from './downloads.ts';

const REEL = 'https://www.instagram.com/reel/DCgGzKqyB4j/';
const apps: TestApp[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.stop()));
});

async function setup(downloadVideo: DownloadVideo | null) {
  const t = await startTestApp({ downloadVideo });
  apps.push(t);
  const cookie = t.hostCookie();
  const game = (await t.call(routes.createGame, { cookie, body: { name: 'Reel Game' } })).body;
  const current = () => t.call(routes.getGame, { cookie, params: { id: game.id } }).then((r) => r.body);
  const settled = () =>
    vi.waitFor(async () => {
      const now = await current();
      if (now.video?.kind === 'instagram' && now.video.download.status === 'downloading') throw new Error('still downloading');
      return now;
    });
  const onDisk = (url: string) => existsSync(path.join(t.config.dataDir, url));
  return { t, cookie, game, current, settled, onDisk };
}

describe('Instagram downloads', () => {
  it('downloads the post so the remote can control it, remembers the link, and clears both together', async () => {
    const download = vi.fn<DownloadVideo>(async (_url, target) => writeFile(target, 'mp4-bytes'));
    const { t, cookie, game, settled, onDisk } = await setup(download);

    const saved = await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: `${REEL}?igsh=xyz` } });
    expect(saved.body.video).toMatchObject({ kind: 'instagram', download: { status: 'downloading' } });
    const done = await settled();
    expect(download).toHaveBeenCalledWith('https://www.instagram.com/p/DCgGzKqyB4j/', expect.stringMatching(/video\/[0-9a-f-]+\.mp4$/));
    expect(done.video).toEqual({ kind: 'file', url: expect.stringMatching(/^\/uploads\/video\/.+\.mp4$/), source: 'https://www.instagram.com/p/DCgGzKqyB4j/' });
    expect(onDisk(done.video.url)).toBe(true);

    const cleared = await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: null } });
    expect(cleared.body.video).toBeNull();
    expect(onDisk(done.video.url)).toBe(false);
  });

  it('keeps the embed and says why when the download fails', async () => {
    const { t, cookie, game, settled } = await setup(async () =>
      Promise.reject(new Error('Requested content is not available, rate-limit reached or login required')),
    );
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: REEL } });
    expect((await settled()).video).toEqual({
      kind: 'instagram',
      instagramId: 'DCgGzKqyB4j',
      download: { status: 'failed', error: 'Requested content is not available, rate-limit reached or login required' },
    });
  });

  it('drops a download whose link was changed while it ran', async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => (finish = resolve));
    const files: string[] = [];
    const { t, cookie, game, current } = await setup(async (_url, target) => {
      files.push(target);
      await gate;
      await writeFile(target, 'old-reel');
    });
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: REEL } });
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: 'https://youtu.be/dQw4w9WgXcQ' } });
    finish();
    await vi.waitFor(() => expect(files).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 50));
    expect((await current()).video).toEqual({ kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' });
    expect(existsSync(files[0]!)).toBe(false);
  });

  it('says how to turn downloads on when yt-dlp is missing', async () => {
    const { t, cookie, game, settled } = await setup(null);
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: REEL } });
    const video = (await settled()).video;
    expect(video.download.error).toBe('instagramDownloadsOff');
    expect(renderMessage(englishMessages, msg('instagramDownloadsOff'))).toMatch(/just bootstrap/);
  });

  it('resumes a download that a restart interrupted', async () => {
    const download = vi.fn<DownloadVideo>(async (_url, target) => writeFile(target, 'mp4-bytes'));
    const { t, game } = await setup(download);
    t.db.update(games).set({ videoKind: 'instagram', videoRef: 'DCgGzKqyB4j', videoJob: 'downloading' }).where(eq(games.id, game.id)).run();
    const restarted = await buildApp({ config: t.config, db: t.db, makeAi: noAi, downloadVideo: download, webDist: null, logger: false });
    await vi.waitFor(() => expect(t.db.select().from(games).where(eq(games.id, game.id)).get()?.videoKind).toBe('file'));
    await restarted.close();
  });
});
