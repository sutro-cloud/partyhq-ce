/** The sign-in page. */
export const signIn = {
  /** Why Google sign-in came back without signing anyone in, by the `?signin=` it names. */
  problems: {
    notAllowed: "That Google account isn't on the guest list for this site. Ask whoever runs it to add your email.",
    cancelled: 'Sign-in was cancelled. Give it another go.',
    failed: "Google sign-in didn't finish. Please try again.",
    unconfigured: 'Google sign-in is not set up on this server yet.',
  },
  nothingSetUp: 'No way to sign in is set up on this server yet. See docs/google-oauth.md.',
  heading: 'Run your own party',
  intro: 'Make a room, get everyone on their phones, and run the show from the TV.',
  signIn: 'Sign in',
  createAccount: 'Create account',
  email: 'Email',
  password: 'Password',
  passwordHint: 'At least 8 characters.',
  or: 'or',
  withGoogle: 'Sign in with Google',
};
