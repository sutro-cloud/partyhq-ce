import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { levelClip } from './speech.ts';

const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;

/** An MP3 tone at the given volume in dB, standing in for a voice clip. */
const tone = (volumeDb: number) =>
  spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.5', '-af', `volume=${volumeDb}dB`, '-f', 'mp3', 'pipe:1']).stdout;

/** Integrated loudness in LUFS, as ffmpeg measures it. */
function loudness(mp3: Buffer): number {
  const report = spawnSync('ffmpeg', ['-hide_banner', '-i', 'pipe:0', '-af', 'loudnorm=print_format=summary', '-f', 'null', '-'], { input: mp3 }).stderr.toString();
  return Number(/Input Integrated:\s+(-?[\d.]+)/.exec(report)![1]);
}

describe.skipIf(!hasFfmpeg)('voice clip leveling', () => {
  it('brings quiet and loud clips to the same loudness, a little above a song', async () => {
    const quiet = await levelClip(tone(-30));
    const loud = await levelClip(tone(-6));
    expect(loudness(tone(-30))).toBeLessThan(-30);
    expect(Math.abs(loudness(quiet) + 12)).toBeLessThan(1);
    expect(Math.abs(loudness(quiet) - loudness(loud))).toBeLessThan(1);
  });

  it('hands back the clip unchanged when ffmpeg cannot read it', async () => {
    const junk = Buffer.from('not audio');
    expect(await levelClip(junk)).toBe(junk);
  });
});
