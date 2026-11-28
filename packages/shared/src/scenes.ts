import { z } from 'zod';

export const SCENE_KEYS = ['race', 'hop', 'toss', 'think', 'relay', 'balance', 'blow', 'dance', 'flip', 'build', 'spotlight'] as const;
export const SceneKey = z.enum(SCENE_KEYS);
export type SceneKey = z.infer<typeof SceneKey>;

/** A scene's look; its name and blurb are in each language's catalog (`scenes`). */
export type SceneInfo = { emoji: string };

export const SCENES: Record<SceneKey, SceneInfo> = {
  race: { emoji: '🏃' },
  hop: { emoji: '🦘' },
  toss: { emoji: '🥧' },
  think: { emoji: '🧠' },
  relay: { emoji: '🏃‍♂️' },
  balance: { emoji: '🎯' },
  blow: { emoji: '💨' },
  dance: { emoji: '🪩' },
  flip: { emoji: '🥤' },
  build: { emoji: '🧱' },
  spotlight: { emoji: '🎭' },
};
