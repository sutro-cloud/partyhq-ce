import { z } from 'zod';

export const SCENE_KEYS = ['race', 'hop', 'toss', 'think'] as const;
export const SceneKey = z.enum(SCENE_KEYS);
export type SceneKey = z.infer<typeof SceneKey>;

export type SceneInfo = { label: string; blurb: string; emoji: string };

export const SCENES: Record<SceneKey, SceneInfo> = {
  race: { label: 'Turkey Trot', blurb: 'Everyone sprints for the finish line.', emoji: '🏃' },
  hop: { label: 'Bounce House', blurb: 'Non-stop jumping chaos.', emoji: '🦘' },
  toss: { label: 'Pie Toss', blurb: 'Pies fly at the target.', emoji: '🥧' },
  think: { label: 'Brain Buster', blurb: 'Thinking caps on for trivia, charades and puzzles.', emoji: '🧠' },
};
