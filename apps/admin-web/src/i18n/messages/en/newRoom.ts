/** Making a room. */
export const newRoom = {
  title: 'New room',
  nameHint: 'Guests type this to join. Letters, numbers, dots and dashes.',
  checking: 'Checking…',
  nameFree: (name: string) => `${name} is free`,
  suggestName: 'Suggest a name',
  youTitle: 'You, in the room',
  youBody: "You're the host. Sign in from your phone or the TV with the room name, your username, and this room's PIN.",
  usernameHint: 'Yours in every room',
  pin: 'PIN',
  pinHint: '4 to 6 digits',
  makingRoom: 'Setting the table…',
  makeRoom: 'Make the room',
};
