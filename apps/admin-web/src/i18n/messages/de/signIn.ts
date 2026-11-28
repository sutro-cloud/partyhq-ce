import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'Dieses Google-Konto steht nicht auf der Gästeliste dieser Seite. Bitte die Betreiber, deine E-Mail-Adresse hinzuzufügen.',
    cancelled: 'Die Anmeldung wurde abgebrochen. Versuch es noch mal.',
    failed: 'Die Anmeldung mit Google wurde nicht abgeschlossen. Bitte versuch es noch mal.',
    unconfigured: 'Die Anmeldung mit Google ist auf diesem Server noch nicht eingerichtet.',
  },
  nothingSetUp: 'Auf diesem Server ist noch keine Anmeldung eingerichtet. Siehe docs/google-oauth.md.',
  heading: 'Gib deine eigene Party',
  intro: 'Leg einen Raum an, hol alle an ihre Handys und leite die Show vom TV aus.',
  signIn: 'Anmelden',
  createAccount: 'Konto erstellen',
  email: 'E-Mail',
  password: 'Passwort',
  passwordHint: 'Mindestens 8 Zeichen.',
  or: 'oder',
  withGoogle: 'Mit Google anmelden',
};
