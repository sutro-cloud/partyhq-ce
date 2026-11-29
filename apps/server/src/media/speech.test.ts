import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { finishClip } from './speech.ts';

const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;

/** An MP3 tone at the given volume in dB, standing in for a voice clip. */
const tone = (volumeDb: number) =>
  spawnSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=1.5',
    '-af',
    `volume=${volumeDb}dB`,
    '-f',
    'mp3',
    'pipe:1',
  ]).stdout;

/** Seconds of audio in an MP3. */
function seconds(mp3: Buffer): number {
  const report = spawnSync('ffmpeg', ['-hide_banner', '-i', 'pipe:0', '-f', 'null', '-'], { input: mp3 }).stderr.toString();
  const [, h, m, sec] = [...report.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].at(-1)!;
  return Number(h) * 3600 + Number(m) * 60 + Number(sec);
}

/** A burst of noise with half a second of silence before and after, like a padded text-to-speech clip. */
const padded = () =>
  spawnSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'anoisesrc=d=1.5:c=pink:a=0.3',
    '-af',
    'adelay=500,apad=pad_dur=0.5',
    '-f',
    'mp3',
    'pipe:1',
  ]).stdout;

/** Integrated loudness in LUFS, as ffmpeg measures it. */
function loudness(mp3: Buffer): number {
  const report = spawnSync('ffmpeg', ['-hide_banner', '-i', 'pipe:0', '-af', 'loudnorm=print_format=summary', '-f', 'null', '-'], {
    input: mp3,
  }).stderr.toString();
  return Number(/Input Integrated:\s+(-?[\d.]+)/.exec(report)![1]);
}

// Each test runs real ffmpeg encodes, which take several seconds when the whole suite runs in parallel.
describe.skipIf(!hasFfmpeg)('finishing voice clips', { timeout: 20_000 }, () => {
  it('brings quiet and loud clips to the same loudness, a little above a song', async () => {
    const quiet = await finishClip(tone(-30));
    const loud = await finishClip(tone(-6));
    expect(loudness(tone(-30))).toBeLessThan(-30);
    expect(Math.abs(loudness(quiet) + 12)).toBeLessThan(1);
    expect(Math.abs(loudness(quiet) - loudness(loud))).toBeLessThan(1);
  });

  it('cuts the silence around the word and plays it faster', async () => {
    const before = padded();
    expect(seconds(before)).toBeGreaterThan(2.4);
    const after = seconds(await finishClip(before));
    expect(after).toBeGreaterThan(1.5 / 1.3 - 0.15);
    expect(after).toBeLessThan(1.5 / 1.3 + 0.15);
  });

  it('hands back the clip unchanged when ffmpeg cannot read it', async () => {
    const junk = Buffer.from('not audio');
    expect(await finishClip(junk)).toBe(junk);
  });
});
