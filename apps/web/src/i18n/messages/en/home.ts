/** Owned by the home screens. Keys are named for what the text is for, not for its wording. */
export const home = {
  live: 'Live',
  offline: 'Offline',
  reconnecting: 'Reconnecting',
  editCharacter: 'Edit your character',
  characterTitle: 'Your character',
  makeCharacter: 'Make your character',
  noTeamYet: 'No team yet',
  knockedOut: (game: string) => `You're out of ${game}`,
  playingNow: (game: string) => `You're up in ${game}!`,
  sittingOut: (game: string) => `Sitting out ${game}`,
  /** The team's place and score, already written out: "2nd place · 5 pts". */
  standing: (place: string, points: string) => `${place} place · ${points}`,
  standings: 'Standings',
  noTeamsTitle: 'No teams yet',
  noTeamsBody: 'The host is still picking teams.',
  happeningNow: 'Happening now',
  myTeam: 'My team',
  mySettings: 'My settings',
  /** Under your own face in My team. */
  you: 'You',
};
