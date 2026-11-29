import { pluralizer } from '../../plural.ts';

const plural = pluralizer('en');

/** The host's Games list, the new-game form, and the ready-made game library. */
export const adminGames = {
  summary: {
    button: 'Player summary',
    title: 'Who plays what',
    hint: 'Every player and the games they’re in, in play order. Tap a game to see its name; faded ones are played.',
    gameCount: (count: number) => plural(count, { zero: 'No games', one: '# game', other: '# games' }),
  },
  gamesFull: (max: number) => `A room holds up to ${max} games. Delete one to add another.`,
  materialsReady: 'Materials ready',
  materialsWarning: (count: number) =>
    plural(count, {
      one: '# game still needs materials. Check them off as they’re ready.',
      other: '# games still need materials. Check them off as they’re ready.',
    }),
  materialsCount: (ready: number, total: number) => `Materials ${ready}/${total}`,
  whatYouNeed: 'What you need',
  perTeam: (count: number) => `${count} per team`,
  wholeTeam: 'Whole team',
  deal: {
    button: 'Pick players',
    title: 'Pick players at random?',
    body: 'Each game not played yet that has a number of players per team gets new players from every team, picked at random. Players who have played the fewest games go first. Completed games, the game on the TV, and games with no number keep their players.',
    confirm: 'Pick players',
    done: 'New players picked. Each game shows who plays.',
  },
  listSearchLabel: 'Search games',
  listSearchPlaceholder: 'Search your games',
  listNoMatch: 'No games match.',
  reorderOff: 'Clear the search to drag games into a new order.',
  title: 'Games',
  library: 'Library',
  /** The button that adds one game. */
  addGame: 'Game',
  emptyTitle: 'No games yet',
  /** {library} is a link to the library. */
  emptyBody: 'Add your first mini game, or pick ready-made ones from the {library}.',
  emptyLibraryLink: 'library',
  newGameTitle: 'New game',
  gameName: 'Game name',
  gameNameHint: "You'll add the rules, video and music next.",
  gameNamePlaceholder: 'Stuff the Turkey',
  createGame: 'Create game',
  reorder: (game: string) => `Reorder ${game}`,
  hasVideo: 'Has a video',
  noVideo: 'No video',
  /** Where each game's song comes from, as a chip on the list; `hint` explains it on hover. */
  song: {
    own: { label: 'Own song', hint: 'Plays its own song.' },
    default: { label: 'Default song', hint: 'Plays the default song from Settings.' },
    off: { label: 'No music', hint: 'Set to play no music.' },
    missing: { label: 'No default song', hint: 'Would play the default song, but Settings has none, so it is quiet.' },
    needed: { label: 'Needs a song', hint: "Hot potato can't start without a song: give it one, or set a default song in Settings." },
  },
  played: 'Played',

  allGames: 'All games',
  libraryTitle: 'Game library',
  libraryBlurb: 'Ready-made games. Adding one copies it into this room, where you can change anything.',
  searchLabel: 'Search the library',
  searchPlaceholder: 'Search: cups, dance, guessing…',
  allTypes: 'All types',
  opening: 'Opening the library…',
  noMatchTitle: 'No games match',
  clearSearch: 'Clear the search',
  /** How many games a search or filter found. */
  gamesMatch: (count: number) => plural(count, { one: '# game matches', other: '# games match' }),
  inThisRoom: 'In this room',
  preview: 'Preview',
  previewLabel: (game: string) => `Preview ${game}`,
  addToRoom: 'Add to this room',
  adding: 'Adding…',
  addedToRoom: 'Added to this room',
  editIt: 'Edit it',
  howToPlay: 'How to play',
  noRules: 'No rules written yet.',
  wordsToGuess: 'Words to guess',
  actions: 'Actions',
  /** The heading over a template's word list: the list's name, then how many. */
  wordsHeading: (label: string, count: number) => `${label} (${count})`,
};
