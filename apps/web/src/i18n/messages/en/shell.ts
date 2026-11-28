/** The phone's frame (tabs, log out), the host's navigation, and the TV's start splash. */
export const shell = {
  /** The bottom tab bar: five words across a phone, so keep each one short. */
  tabs: {
    home: 'Home',
    games: 'Games',
    scores: 'Scores',
    host: 'Host',
    logOut: 'Log out',
  },
  /** Names the bottom tab bar for screen readers. */
  mainNav: 'Main',
  logOutConfirm: {
    title: 'Log out?',
    body: "You'll need your username and PIN to get back in.",
    confirm: 'Log out',
  },
  /** The host's own navigation. */
  /** The host's five tabs share a phone's width: each word must stay about as short as these. */
  hostNav: {
    label: 'Host',
    remote: 'Remote',
    players: 'Players',
    teams: 'Teams',
    games: 'Games',
    settings: 'Settings',
  },
  tv: {
    start: 'Tap to start the show',
    startHint: 'One tap turns the sound on and fills the screen',
    logOut: 'Log out',
  },
};
