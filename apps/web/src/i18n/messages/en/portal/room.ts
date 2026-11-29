/** One room's page: opening it, renaming it, changing the host PIN, deleting it. */
export const room = {
  startParty: 'Start the party',
  /** Bold `{host}`, `{url}`, `{room}`, `{username}`. */
  openWithHost:
    'Each button opens a new tab signed in as {host}. On another device, open {url} and sign in with room {room}, username {username} and your PIN.',
  /** Bold `{url}` and `{room}`. */
  openWithoutHost: 'Each button opens a new tab signed in as the host. On another device, open {url} and sign in with room {room} and your PIN.',
  /** Bold `{url}` and `{room}`. */
  guestsOpen: 'Guests open {url} and type room {room}.',
  copyInvite: 'Copy invite',
  copied: 'Copied!',
  /** The text copied for guests. */
  invite: (url: string, room: string) => `Join the party at ${url}: room ${room}`,
  renameHint: "Guests type this to join. Renaming doesn't sign anyone out, but tell them the new name.",
  newPin: 'New host PIN',
  newPinHint: 'Changing it signs the host out on every phone and TV.',
  pinPlaceholder: '4 to 6 digits',
  pinChanged: 'PIN changed.',
  deleteTitle: 'Delete this room',
  deleteBody: 'Its players, teams, games, scores, photos and avatars go for good, and everyone in it is signed out.',
  deleteRoom: 'Delete room',
  confirmDelete: (name: string) => `Delete ${name}?`,
  cannotUndo: 'This cannot be undone.',
};
