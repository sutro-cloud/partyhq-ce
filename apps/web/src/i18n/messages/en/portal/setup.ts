/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup = {
  welcome: 'Welcome to the party!',
  intro: "Nobody runs this app yet. Set up its admin: you'll make rooms, host the parties, and hold the AI keys.",
  /** "Step 1 of 2". */
  step: (n: number, of: number) => `Step ${n} of ${of}`,
  youTitle: 'Who are you?',
  youBody:
    "You're the host in every room you make, so you play too. Guests see your display name on the TV. You sign in here, and to the game on your phone or the TV, with your username.",
  usernameHint: "Yours alone, and it can't change later.",
  confirmPassword: 'Password again',
  passwordsDiffer: "The two passwords don't match.",
  next: 'Next',
  back: 'Back',
  keysTitle: 'AI keys',
  keysBody: 'They turn on the AI features. Both are optional, and you can add or change them any time under AI keys.',
  finishing: 'Setting the table…',
  finish: 'Finish setup',
  skipKeys: 'Finish without keys',
};
