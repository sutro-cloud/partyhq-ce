import { pluralizer } from '../../plural.ts';

const plural = pluralizer('en');
const ORDINAL = new Intl.PluralRules('en', { type: 'ordinal' });
const SUFFIX: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' };

/** Words every screen uses. Add here only what is truly generic; a feature's own wording lives in its namespace. */
export const common = {
  /** Read out for the crown on a host's avatar. */
  host: 'Host',
  /** Names the bar that jumps between a long page's sections. */
  jumpTo: 'Jump to',
  appName: 'PlayGiving',
  save: 'Save',
  saving: 'Saving…',
  cancel: 'Cancel',
  close: 'Close',
  delete: 'Delete',
  done: 'Done',
  edit: 'Edit',
  back: 'Back',
  next: 'Next',
  tryAgain: 'Try again',
  loading: 'Loading…',
  tuningIn: 'Tuning in…',
  yes: 'Yes',
  no: 'No',
  on: 'On',
  off: 'Off',
  backToLobby: 'Back to lobby',
  /** "1st", "2nd", "3rd": a place in a ranking. */
  ordinal: (n: number) => `${n}${SUFFIX[ORDINAL.select(n)] ?? 'th'}`,
  /** "{n} pts", after a score. */
  points: (n: number) => plural(n, { one: '# pt', other: '# pts' }),
  /** A game length: "45 s", "1 min", "1 min 30 s". */
  duration: (seconds: number) => {
    if (seconds < 60) return `${seconds} s`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
  },
  players: (n: number) => plural(n, { one: '# player', other: '# players' }),
  teams: (n: number) => plural(n, { one: '# team', other: '# teams' }),
  games: (n: number) => plural(n, { one: '# game', other: '# games' }),
  language: {
    label: 'Language',
    /** The player follows the room's language; the name is in that language. */
    followRoom: (name: string) => `Room language (${name})`,
  },
  errors: {
    unreachable: "Can't reach the party server. Check the Wi-Fi.",
    generic: 'Something went wrong.',
    status: (status: number) => `Something went wrong (${status}).`,
    contractDrift: 'The server sent an unexpected reply. Reload the page.',
  },
};
