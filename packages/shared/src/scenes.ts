import { z } from 'zod';

export const SCENE_KEYS = ['race', 'hop', 'toss', 'think', 'relay', 'balance', 'blow', 'dance', 'flip', 'build', 'spotlight'] as const;
export const SceneKey = z.enum(SCENE_KEYS);
export type SceneKey = z.infer<typeof SceneKey>;

export type SceneInfo = { label: string; blurb: string; emoji: string };

export const SCENES: Record<SceneKey, SceneInfo> = {
  race: { label: 'Turkey Trot', blurb: 'Everyone sprints for the finish line.', emoji: '🏃' },
  hop: { label: 'Bounce House', blurb: 'Non-stop jumping chaos.', emoji: '🦘' },
  toss: { label: 'Pie Toss', blurb: 'Pies fly at the target.', emoji: '🥧' },
  think: { label: 'Brain Buster', blurb: 'Thinking caps on for trivia, charades and puzzles.', emoji: '🧠' },
  relay: { label: 'Relay Dash', blurb: 'One runner at a time carries the goods and tags the next teammate.', emoji: '🏃‍♂️' },
  balance: { label: 'Steady Hands', blurb: 'Pairs guide a wobbly ball along a string toward the cup.', emoji: '🎯' },
  blow: { label: 'Huff & Puff', blurb: 'Puffed cheeks, big gusts, and notes fluttering away.', emoji: '💨' },
  dance: { label: 'Dance Floor', blurb: 'Disco lights and wiggles while sticky notes fly off.', emoji: '🪩' },
  flip: { label: 'Flip Frenzy', blurb: 'Cups and bottles spin through the air and stick the landing.', emoji: '🥤' },
  build: { label: 'Build It', blurb: 'Cups and blocks stack into a wobbly tower.', emoji: '🧱' },
  spotlight: { label: 'Spotlight', blurb: 'One performer on stage while the team cheers, boos, and hints.', emoji: '🎭' },
};
