/** Signing in: the room, then the guest's name and PIN; and the host's "Open room" landing. */
export const login = {
  whichRoom: 'Which room?',
  room: 'Room',
  roomHint: 'Ask the host for the room name.',
  /** Back to the room step; reads as a button next to the room's name. */
  changeRoom: 'Change the room',
  findingRoom: 'Finding the room…',
  whoIsPlaying: "Who's playing?",
  pickYourName: 'Pick your name',
  username: 'Username',
  pin: 'PIN',
  askHostPin: 'Ask the host for yours',
  askHostUsernameAndPin: 'Ask the host for your username and PIN',
  checking: 'Checking…',
  letsPlay: "Let's play!",
  /** Two guests with the same name are told apart by their usernames. */
  sameName: (name: string, username: string) => `${name} (${username})`,
  /** Under the login form: where hosts make and manage their rooms. */
  adminPortal: 'Hosting a party? Open the admin portal',
  launch: {
    opening: 'Opening your room…',
    missingPass: 'This link is missing its pass. Open the room again from the admin portal.',
    useLoginInstead: 'Log in with a PIN instead',
  },
};
