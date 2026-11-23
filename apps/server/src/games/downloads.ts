import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { instagramUrl } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import { REPO_ROOT } from '../config.ts';
import type { Db } from '../db/client.ts';
import { games } from '../db/schema.ts';
import type { Uploads } from '../media/uploads.ts';
import type { Realtime } from '../realtime/socket.ts';

/** Saves the video at a post `url` as an MP4 at `target`. Rejects with a short reason a host can read. */
export type DownloadVideo = (url: string, target: string) => Promise<void>;

const TIMEOUT_MS = 5 * 60_000;
/** `just bootstrap` installs yt-dlp here, so it does not depend on anything installed system-wide. */
const LOCAL_YT_DLP = path.join(REPO_ROOT, '.tools/ytdlp/bin/yt-dlp');

/** The yt-dlp to run: the project's own copy, else one on PATH, else none. */
export function findYtDlp(): string | null {
  if (existsSync(LOCAL_YT_DLP)) return LOCAL_YT_DLP;
  return spawnSync('yt-dlp', ['--version'], { stdio: 'ignore' }).status === 0 ? 'yt-dlp' : null;
}

export function ytDlpDownloader(bin: string): DownloadVideo {
  return (url, target) => runYtDlp(bin, ['-f', 'mp4/bv*+ba/b', '--merge-output-format', 'mp4', '--max-filesize', '800M', '-o', target, url], readableReason);
}

/** Runs yt-dlp to completion; on failure, rejects with its last ERROR line made readable. */
export function runYtDlp(bin: string, args: string[], readable: (line: string) => string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['--no-progress', '--no-playlist', ...args], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(new Error(`Could not run yt-dlp: ${error.message}`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve();
      // yt-dlp's last ERROR line says why (private post, login required, removed).
      const reason =
        stderr
          .split('\n')
          .reverse()
          .find((line) => line.startsWith('ERROR:')) ?? `yt-dlp stopped (exit ${code ?? 'killed'})`;
      reject(new Error(readable(reason)));
    });
  });
}

/** yt-dlp explains failures for developers (cookies, wiki links); the host needs the gist. */
function readableReason(line: string): string {
  if (/empty media response|login|cookies|not available|private/i.test(line)) {
    return "Instagram wouldn't share this video without a login. Check the post is public, or upload the video file instead.";
  }
  if (/404|not found|does not exist/i.test(line)) return 'That Instagram post was not found. It may have been removed.';
  return line.replace(/^ERROR:\s*(\[\w+\]\s*)?/, '').slice(0, 300);
}

/**
 * Turns an Instagram link into a video file on the server, so the remote can play, pause, and
 * seek it like an upload. The game shows Instagram's embed player until the file is ready; if the
 * download fails it keeps the embed and says why. A download only lands if the game still points
 * at the same post when it finishes, so changing the link mid-download is safe.
 */
export class VideoDownloads {
  constructor(private readonly deps: { db: Db; uploads: Uploads; realtime: Realtime; download: DownloadVideo | null }) {}

  /** Call after a game's video was set to this Instagram post with its job marked `downloading`. */
  start(gameId: string, instagramId: string): void {
    void this.run(gameId, instagramId);
  }

  /** A restart kills downloads in flight; their games are still marked `downloading`, so run them again. */
  resumeInterrupted(): void {
    for (const row of this.deps.db.select().from(games).where(eq(games.videoJob, 'downloading')).all()) {
      if (row.videoKind === 'instagram' && row.videoRef) this.start(row.id, row.videoRef);
    }
  }

  /** The game's room while it still wants this post, else null. */
  private stillWants(gameId: string, instagramId: string): string | null {
    const row = this.deps.db.select().from(games).where(eq(games.id, gameId)).get();
    return row?.videoKind === 'instagram' && row.videoRef === instagramId ? row.roomId : null;
  }

  private async run(gameId: string, instagramId: string): Promise<void> {
    const { db, uploads, realtime, download } = this.deps;
    const fail = (error: string) => {
      const roomId = this.stillWants(gameId, instagramId);
      if (!roomId) return;
      db.update(games).set({ videoJob: 'failed', videoJobError: error }).where(eq(games.id, gameId)).run();
      realtime.changed(roomId, 'games');
    };
    if (!download) return fail('Instagram downloads are off: run `just bootstrap` to install yt-dlp, then save the link again.');

    const { relPath, absPath } = uploads.reserve('video', 'video/mp4');
    const source = instagramUrl(instagramId);
    try {
      await download(source, absPath);
      if ((await stat(absPath)).size === 0) throw new Error('The download came back empty.');
      const roomId = this.stillWants(gameId, instagramId);
      if (!roomId) {
        await rm(absPath, { force: true });
        return;
      }
      db.update(games).set({ videoKind: 'file', videoRef: relPath, videoSource: source, videoJob: 'idle', videoJobError: null }).where(eq(games.id, gameId)).run();
      realtime.changed(roomId, 'games');
    } catch (error) {
      await rm(absPath, { force: true });
      fail(error instanceof Error ? error.message : String(error));
    }
  }
}
