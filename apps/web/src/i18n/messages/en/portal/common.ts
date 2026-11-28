import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('en');

/** Words every page uses. Add here only what is truly generic; a page's own wording lives in its namespace. */
export const common = {
  /** The browser tab's title. */
  // The site's name stays the same in every language, as on its wordmark.
  pageTitle: 'Party HQ · Admin portal',
  hostHq: 'Admin portal',
  tryAgain: 'Try again',
  save: 'Save',
  /** What the loading screen says until a page names what it waits for. */
  warmingUp: 'Warming up the oven…',
  language: 'Language',
  allRooms: 'All rooms',
  backToRooms: 'Back to your rooms',
  roomName: 'Room name',
  displayName: 'Display name',
  username: 'Username',
  players: (n: number) => plural(n, { one: '# player', other: '# players' }),
  teams: (n: number) => plural(n, { one: '# team', other: '# teams' }),
  games: (n: number) => plural(n, { one: '# game', other: '# games' }),
};
