/** Owned by the tour screens. Keys are named for what the text is for, not for its wording. */
export const tour = {
  heading: 'Play along on your phone',
  /** The frame that shows the real app, for screen readers. */
  phoneFrameTitle: "The app on a guest's phone",
  steps: {
    join: {
      title: 'Join the party',
      /** `address` is the web address to open and `room` the room's name; either may be unknown. `pickName` is true when the login lists names instead of asking for a username. */
      caption: (info: { address: string | null; room: string | null; pickName: boolean }) =>
        `${info.address ? `Open ${info.address} on your phone` : 'Open the game on your phone'}, type the room name${info.room ? ` (${info.room})` : ''}, then ${info.pickName ? 'pick your name' : 'your username'} and your PIN.`,
    },
    react: {
      title: 'React on the TV',
      caption: 'Tap a face on Home and your character pops up right here on the TV. Type a few words first, and your character shouts them.',
    },
    games: {
      title: 'See the games',
      caption: 'The Games tab has every game: who plays, how to play, and the video that explains it.',
    },
    scores: {
      title: 'Follow the scores',
      caption: 'Scores shows every team’s points and who’s winning, updated after every game.',
    },
    celebrate: {
      title: 'Make a super celebration',
      caption: 'Describe a scene, pick one or two characters, and AI makes a short video starring them. When it’s ready, send it to the TV.',
    },
  },
  /** What the guest shouts in the demo: with their team, or without. */
  shout: {
    forTeam: (team: string) => `Go ${team}!`,
    noTeam: 'Best party ever!',
  },
  /** Example super celebrations the tour plays: a short name and the scene described to make each video. */
  examples: {
    solo: { label: 'One character', prompt: 'Alejandra dancing on a pumpkin pie' },
    duo: { label: 'Two characters', prompt: 'Dario taunting Jonathan for winning the bottle flip' },
  },
  exampleVideoLabel: (prompt: string) => `An example super celebration: ${prompt}`,
  /** What a phone shows while the TV runs the tour. */
  phone: {
    lookAtTv: 'Look at the TV',
    lookAtTvHint: "It's showing how to use this app, one tap at a time.",
  },
};
