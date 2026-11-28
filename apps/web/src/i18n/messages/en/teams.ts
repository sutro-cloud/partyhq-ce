/** The host's Teams page: columns, drag and drop, and the team form. */
export const teams = {
  needMoreTeams: (players: number, teams: number, max: number) => `${players} players need at least ${teams} teams to shuffle: a team holds up to ${max}.`,
  shuffleConfirm: {
    title: 'Shuffle the teams?',
    body: 'Every player moves to a random team, with the teams kept even. The teams as they are now are lost.',
    confirm: 'Shuffle',
  },
  title: 'Teams',
  addTeam: 'Team',
  shuffle: 'Shuffle evenly',
  emptyTitle: 'No teams yet',
  emptyBody: 'Create a couple of teams, then drag players in or shuffle.',
  unassigned: 'Unassigned',
  dropHere: 'Drop players here',
  noTeam: 'No team',
  moveToTeam: (player: string) => `Move ${player} to a team`,
  editTeam: (team: string) => `Edit ${team}`,
  editSheetTitle: 'Edit team',
  newSheetTitle: 'New team',
  /** Shown in the preview banner until a name is typed. */
  nameFallback: 'Team name',
  teamName: 'Team name',
  teamNamePlaceholder: 'Gravy Train',
  color: 'Color',
  /** Screen readers: one color swatch, named by its hex value. */
  colorSwatch: (hex: string) => `Color ${hex}`,
  mascot: 'Mascot',
  customMascot: 'Custom mascot emoji',
  saveTeam: 'Save team',
  createTeam: 'Create team',
  deleteTeam: 'Delete team',
};
