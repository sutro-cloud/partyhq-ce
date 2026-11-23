import { existsSync } from 'node:fs';
import { rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import type { SongAudio } from '@playgiving/shared';
import { uploadUrl } from '../db/mappers.ts';
import { runYtDlp } from '../games/downloads.ts';
import type { Realtime } from '../realtime/socket.ts';
import type { Uploads } from './uploads.ts';

/** Saves the audio of the YouTube video at `url` to `target`. Rejects with a short reason a host can read. */
export type DownloadAudio = (url: string, target: string) => Promise<void>;

export function ytDlpAudioDownloader(bin: string): DownloadAudio {
  return (url, target) => runYtDlp(bin, ['-f', 'bestaudio[ext=m4a]/bestaudio[ext=mp4]/bestaudio', '--max-filesize', '60M', '-o', target, url], youTubeReason);
}

function youTubeReason(line: string): string {
  if (/sign in|login|cookies|bot/i.test(line)) return "YouTube wouldn't share this song without a login. Upload the song file instead.";
  if (/unavailable|private|removed|not available/i.test(line)) return 'YouTube says this video is unavailable. Try another link, or upload the song file.';
  return line.replace(/^ERROR:\s*(\[\w+\]\s*)?/, '').slice(0, 300);
}

/**
 * Downloads the audio of YouTube songs, so the TV plays them as files instead of through YouTube's
 * player, which some videos and some TV browsers refuse. One file per video, shared by every game
 * and setting that uses it: `music/youtube-<id>.m4a`, written under a temporary name and renamed
 * once whole, so a file on disk is always a finished download.
 */
export class SongAudioDownloads {
  private readonly failures = new Map<string, string>();
  private readonly running = new Set<string>();

  constructor(private readonly deps: { uploads: Uploads; realtime: Realtime; download: DownloadAudio | null }) {}

  private relPath(youtubeId: string) {
    return `music/youtube-${youtubeId}.m4a`;
  }

  /** Where a song's audio stands; the game and settings payloads carry it. */
  readonly status = (youtubeId: string): SongAudio => {
    const relPath = this.relPath(youtubeId);
    if (existsSync(path.join(this.deps.uploads.dir, relPath))) return { state: 'ready', url: uploadUrl(relPath)! };
    const failure = this.failures.get(youtubeId);
    if (failure) return { state: 'failed', error: failure };
    if (!this.deps.download) return { state: 'failed', error: 'Song downloads are off: run `just bootstrap` to install yt-dlp.' };
    return { state: 'downloading' };
  };

  /** Starts the download unless the audio is already here or on its way. Setting a link again retries a failure. */
  ensure(youtubeId: string): void {
    if (this.running.has(youtubeId) || this.status(youtubeId).state === 'ready' || !this.deps.download) return;
    this.failures.delete(youtubeId);
    this.running.add(youtubeId);
    void this.run(youtubeId, this.deps.download);
  }

  private async run(youtubeId: string, download: DownloadAudio): Promise<void> {
    const target = path.join(this.deps.uploads.dir, this.relPath(youtubeId));
    const partial = `${target}.partial`;
    try {
      await download(`https://www.youtube.com/watch?v=${youtubeId}`, partial);
      if ((await stat(partial)).size === 0) throw new Error('The download came back empty.');
      await rename(partial, target);
    } catch (error) {
      await rm(partial, { force: true });
      this.failures.set(youtubeId, error instanceof Error ? error.message : String(error));
    } finally {
      this.running.delete(youtubeId);
      // Both carry songs: games their own, settings the default and podium songs.
      // A song can be in any room's games or settings.
      this.deps.realtime.changedEverywhere('games');
      this.deps.realtime.changedEverywhere('settings');
    }
  }
}
