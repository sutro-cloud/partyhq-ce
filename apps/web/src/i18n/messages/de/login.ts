import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: 'Welcher Raum?',
  room: 'Raum',
  roomHint: 'Frag den Host nach dem Namen des Raums.',
  changeRoom: 'Raum wechseln',
  findingRoom: 'Raum wird gesucht…',
  whoIsPlaying: 'Wer spielt mit?',
  pickYourName: 'Wähl deinen Namen',
  username: 'Benutzername',
  pin: 'PIN',
  askHostPin: 'Frag den Host danach',
  askHostUsernameAndPin: 'Frag den Host nach deinem Benutzernamen und deiner PIN',
  checking: 'Prüfe…',
  letsPlay: 'Los geht’s!',
  sameName: (name, username) => `${name} (${username})`,
  adminPortal: 'Du richtest eine Party aus? Öffne das Admin-Portal',
  launch: {
    opening: 'Dein Raum wird geöffnet…',
    missingPass: 'Diesem Link fehlt der Zugangsschlüssel. Öffne den Raum noch mal über das Admin-Portal.',
    useLoginInstead: 'Lieber mit PIN anmelden',
  },
};
