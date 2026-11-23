import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { uploadUrl } from '../db/mappers.ts';
import type { Realtime } from '../realtime/socket.ts';
import type { Uploads } from './uploads.ts';

/** Says `text` out loud: an MP3 of it. */
export type Speak = (text: string) => Promise<Buffer>;

/** How the host's voice sounds: a game show caller, one word or phrase at a time. */
const VOICE_DIRECTION = 'You are an energetic party game host. Call out the words loudly and clearly, once, with excitement. Do not add anything.';

export function openAiSpeaker({ apiKey, model, voice }: { apiKey: string; model: string; voice: string }): Speak {
  return async (text) => {
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, voice, input: text, instructions: VOICE_DIRECTION, response_format: 'mp3' }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`OpenAI speech failed (${response.status})`);
    return Buffer.from(await response.arrayBuffer());
  };
}

const CONCURRENCY = 2;

/**
 * Voice clips of random action's actions, made once and kept as files: `speech/<hash>.mp3`, the
 * hash covering the voice too, so changing it makes fresh clips. A clip is written under a
 * temporary name and renamed when whole, so a file on disk is always a finished clip.
 */
export class SpeechClips {
  private readonly queue: string[] = [];
  private readonly busy = new Set<string>();
  private active = 0;

  constructor(private readonly deps: { uploads: Uploads; realtime: Realtime; speak: Speak | null; voice: string }) {
    mkdirSync(path.join(deps.uploads.dir, 'speech'), { recursive: true });
  }

  private relPath(text: string) {
    const hash = createHash('sha1').update(`${this.deps.voice}\n${text}`).digest('hex').slice(0, 24);
    return `speech/${hash}.mp3`;
  }

  /** The clip for `text`, or null while it is being made (or when speech is off). */
  readonly url = (text: string): string | null => {
    const relPath = this.relPath(text);
    return existsSync(path.join(this.deps.uploads.dir, relPath)) ? uploadUrl(relPath) : null;
  };

  /** Makes any missing clips; one that failed is tried again the next time it is asked for. */
  ensure(texts: readonly string[]): void {
    if (!this.deps.speak) return;
    for (const text of new Set(texts)) {
      if (this.busy.has(text) || this.url(text)) continue;
      this.busy.add(text);
      this.queue.push(text);
    }
    this.pump();
  }

  private pump() {
    while (this.active < CONCURRENCY && this.queue.length) {
      const text = this.queue.shift()!;
      this.active++;
      void this.make(text).finally(() => {
        this.active--;
        this.busy.delete(text);
        this.pump();
      });
    }
  }

  private async make(text: string) {
    const target = path.join(this.deps.uploads.dir, this.relPath(text));
    const partial = `${target}.partial`;
    try {
      await writeFile(partial, await this.deps.speak!(text));
      await rename(partial, target);
      this.deps.realtime.changedEverywhere('games');
    } catch (error) {
      await rm(partial, { force: true });
      console.warn(`Could not make the voice clip for "${text}": ${error instanceof Error ? error.message : error}`);
    }
  }
}
