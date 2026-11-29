import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LANGUAGE_INFO, type Language } from '@playgiving/shared';
import { uploadUrl } from '../db/mappers.ts';
import type { Uploads } from './uploads.ts';

/** Says `text` out loud in `language`: an MP3 of it. */
export type Speak = (text: string, language: Language) => Promise<Buffer>;

/** How the host's voice sounds: a game show caller, one word or phrase at a time. */
const VOICE_DIRECTION =
  'You are a super excited game show announcer at a family party. Shout the words fast and punchy, with huge energy and a big smile, like the most thrilling moment of the show, loud and clear, once. Do not draw them out. Do not add anything.';

/** The direction in the room's language: the words are said as a native speaker of it would say them. English is the original. */
export const voiceDirection = (language: Language): string =>
  language === 'en'
    ? VOICE_DIRECTION
    : `${VOICE_DIRECTION} Speak ${LANGUAGE_INFO[language].english}, pronouncing the words as a native ${LANGUAGE_INFO[language].english} speaker would.`;

/**
 * Every clip is evened out to this loudness (LUFS), a little louder than a typical song (about -14),
 * so each word sounds the same and comes through over the music. Text to speech arrives near -24.
 */
const CLIP_LUFS = -12;
/** Bumped when the clip processing changes, so old clips are made again. */
const LEVELING = 3;
/** ffmpeg reports an empty clip at -70 LUFS; anything this quiet has no word left in it. */
const SILENT_LUFS = -60;
/** Text to speech draws single words out; this plays them faster without changing the pitch. */
const TEMPO = 1.3;
/** Cuts the silence before and after the word, so it lands the moment it is called. */
const TRIM =
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse';

/** Shouted words have sharp peaks; squeezing them first lets the whole word come up to the target. */
const COMPRESS = 'acompressor=threshold=-30dB:ratio=6:attack=2:release=60';
/** About -1.5 dB, so the gain never clips. */
const PEAK_LIMIT = 'alimiter=limit=0.84:level=disabled';

function ffmpeg(args: string[], input: Buffer): Promise<{ ok: boolean; stdout: Buffer; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('ffmpeg', ['-hide_banner', ...args]);
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => err.push(chunk));
    child.on('error', () => resolve({ ok: false, stdout: Buffer.alloc(0), stderr: '' }));
    child.on('close', (code) => resolve({ ok: code === 0, stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString() }));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

/**
 * The clip ready for the TV: silence trimmed, sped up to TEMPO, and at CLIP_LUFS (compressed,
 * measured, then turned up by exactly what it lacks, so every word lands within about a unit of the
 * others). Without ffmpeg, or for audio it can't read, the clip as it came.
 */
export async function finishClip(mp3: Buffer): Promise<Buffer> {
  // A perfectly steady sound can read as silence to the trim; then the clip is finished untrimmed.
  return (await shapeClip(mp3, `${TRIM},atempo=${TEMPO}`)) ?? (await shapeClip(mp3, `atempo=${TEMPO}`)) ?? mp3;
}

/** The clip through `filters`, compressed and brought to CLIP_LUFS; null if nothing audible is left. */
async function shapeClip(mp3: Buffer, filters: string): Promise<Buffer | null> {
  const shape = `${filters},${COMPRESS}`;
  const measured = await ffmpeg(['-i', 'pipe:0', '-af', `${shape},ebur128=framelog=quiet`, '-f', 'null', '-'], mp3);
  const loudness = Number(/Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(measured.stderr)?.[1]);
  if (!measured.ok || !Number.isFinite(loudness) || loudness < SILENT_LUFS) return null;
  const gain = (CLIP_LUFS - loudness).toFixed(1);
  const leveled = await ffmpeg(
    ['-loglevel', 'error', '-i', 'pipe:0', '-af', `${shape},volume=${gain}dB,${PEAK_LIMIT}`, '-ar', '24000', '-f', 'mp3', 'pipe:1'],
    mp3,
  );
  return leveled.ok && leveled.stdout.length ? leveled.stdout : null;
}

export function openAiSpeaker({ apiKey, model, voice }: { apiKey: string; model: string; voice: string }): Speak {
  return async (text, language) => {
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, voice, input: text, instructions: voiceDirection(language), response_format: 'mp3' }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`OpenAI speech failed (${response.status})`);
    return finishClip(Buffer.from(await response.arrayBuffer()));
  };
}

const CONCURRENCY = 2;
/** Clips finished close together are announced together, so a game with 20 new actions refreshes screens once, not 20 times. */
const ANNOUNCE_EVERY_MS = 1000;

/** A room's voice: how it sounds (the model and voice, part of every clip's name) and what makes the sound. */
export type Speaker = { voice: string; speak: Speak };
/** The voice OpenAI reads every room's actions in; the model is the room owner's pick. */
export const SPEECH_VOICE = 'coral';
export const speechVoice = (model: string) => `${model}/${SPEECH_VOICE}`;

/** One clip to make: the words, in the room's language and voice. */
type Clip = { text: string; language: Language; voice: string };
type Line = Clip & { speak: Speak };
const lineKey = ({ text, language, voice }: Clip) => `${voice}\n${language}\n${text}`;

/**
 * Voice clips of random action's actions, made once and kept as files: `speech/<hash>.mp3`, the
 * hash covering the voice and the language too, so changing either makes fresh clips. A clip is written under a
 * temporary name and renamed when whole, so a file on disk is always a finished clip. Clips are
 * never deleted, so once one is seen on disk it is remembered instead of looked up again.
 */
export class SpeechClips {
  private readonly queue: Line[] = [];
  private readonly busy = new Set<string>();
  private active = 0;
  private readonly onDisk = new Set<string>();
  /** Clips finished since the last announcement, and the timer that will announce them. */
  private readonly finished = new Set<string>();
  private announcing: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly deps: {
      uploads: Uploads;
      /** Hears which texts got their clips, in batches, so the screens showing those games can refresh. */
      onReady: (texts: string[]) => void;
      announceEveryMs?: number;
    },
  ) {
    mkdirSync(path.join(deps.uploads.dir, 'speech'), { recursive: true });
  }

  /** Drops an announcement still waiting, when the server shuts down. */
  stop(): void {
    if (this.announcing) clearTimeout(this.announcing);
    this.announcing = null;
  }

  private relPath({ text, language, voice }: Clip) {
    // The direction (which names the language) and loudness are part of the name too, so changing either makes new clips.
    const hash = createHash('sha1')
      .update(`${voice}\n${voiceDirection(language)}\n${CLIP_LUFS}/${LEVELING}\n${text}`)
      .digest('hex')
      .slice(0, 24);
    return `speech/${hash}.mp3`;
  }

  /** The clip for `text` in `language` and `voice`, or null while it is being made (or when speech is off). */
  readonly url = (text: string, language: Language, voice: string): string | null => {
    const relPath = this.relPath({ text, language, voice });
    if (!this.onDisk.has(relPath)) {
      if (!existsSync(path.join(this.deps.uploads.dir, relPath))) return null;
      this.onDisk.add(relPath);
    }
    return uploadUrl(relPath);
  };

  /** Makes any missing clips of `texts` in `language`; one that failed is tried again the next time it is asked for. */
  ensure(texts: readonly string[], language: Language, speaker: Speaker | null): void {
    if (!speaker) return;
    for (const text of new Set(texts)) {
      const line = { text, language, voice: speaker.voice, speak: speaker.speak };
      if (this.busy.has(lineKey(line)) || this.url(text, language, speaker.voice)) continue;
      this.busy.add(lineKey(line));
      this.queue.push(line);
    }
    this.pump();
  }

  private pump() {
    while (this.active < CONCURRENCY && this.queue.length) {
      const line = this.queue.shift()!;
      this.active++;
      void this.make(line).finally(() => {
        this.active--;
        this.busy.delete(lineKey(line));
        this.pump();
      });
    }
  }

  private async make(line: Line) {
    const { text } = line;
    const target = path.join(this.deps.uploads.dir, this.relPath(line));
    const partial = `${target}.partial`;
    try {
      await writeFile(partial, await line.speak(text, line.language));
      await rename(partial, target);
      this.onDisk.add(this.relPath(line));
      this.announce(text);
    } catch (error) {
      await rm(partial, { force: true });
      console.warn(`Could not make the voice clip for "${text}": ${error instanceof Error ? error.message : error}`);
    }
  }

  private announce(text: string) {
    this.finished.add(text);
    this.announcing ??= setTimeout(() => {
      this.announcing = null;
      const texts = [...this.finished];
      this.finished.clear();
      this.deps.onReady(texts);
    }, this.deps.announceEveryMs ?? ANNOUNCE_EVERY_MS);
  }
}
