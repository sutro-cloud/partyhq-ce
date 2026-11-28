import type { SceneKey } from '@playgiving/shared';

/** The TV animations a game can play, by name and one line about them. */
export const scenes: Record<SceneKey, { label: string; blurb: string }> = {
  race: { label: 'Turkey Trot', blurb: 'Everyone sprints for the finish line.' },
  hop: { label: 'Bounce House', blurb: 'Non-stop jumping chaos.' },
  toss: { label: 'Pie Toss', blurb: 'Pies fly at the target.' },
  think: { label: 'Brain Buster', blurb: 'Thinking caps on for trivia, charades and puzzles.' },
  relay: { label: 'Relay Dash', blurb: 'One runner at a time carries the goods and tags the next teammate.' },
  balance: { label: 'Steady Hands', blurb: 'Pairs guide a wobbly ball along a string toward the cup.' },
  blow: { label: 'Huff & Puff', blurb: 'Puffed cheeks, big gusts, and notes fluttering away.' },
  dance: { label: 'Dance Floor', blurb: 'Disco lights and wiggles while sticky notes fly off.' },
  flip: { label: 'Flip Frenzy', blurb: 'Cups and bottles spin through the air and stick the landing.' },
  build: { label: 'Build It', blurb: 'Cups and blocks stack into a wobbly tower.' },
  spotlight: { label: 'Spotlight', blurb: 'One performer on stage while the team cheers, boos, and hints.' },
};
