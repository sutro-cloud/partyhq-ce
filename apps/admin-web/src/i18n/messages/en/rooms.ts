/** The list of the host's rooms, and the buttons each room card shares with its own page. */
export const rooms = {
  title: 'Your rooms',
  newRoom: 'New room',
  finding: 'Finding your rooms…',
  emptyTitle: 'No rooms yet',
  emptyBody: 'A room is one party: its players, teams, games, and scores. Make one, then send everyone its name.',
  makeFirst: 'Make your first room',
  /** `date` is already formatted. */
  madeOn: (date: string) => `Made ${date}`,
  manage: 'Manage',
  /** Bold `{url}` and `{room}`. */
  guestsJoin: 'Guests join at {url} with room {room}',
  /** After a game count: "3 games · 1 played". */
  gamesPlayed: (n: number) => `${n} played`,
  openTv: 'Open the TV',
  hostRemote: 'Host remote',
};
