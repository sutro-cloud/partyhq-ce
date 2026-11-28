import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: 'Start',
    games: 'Spiele',
    scores: 'Punkte',
    host: 'Host',
    logOut: 'Abmelden',
  },
  mainNav: 'Hauptmenü',
  logOutConfirm: {
    title: 'Abmelden?',
    body: 'Zum Wiederkommen brauchst du deinen Benutzernamen und deine PIN.',
    confirm: 'Abmelden',
  },
  hostNav: {
    label: 'Host',
    remote: 'Regie',
    players: 'Spieler',
    teams: 'Teams',
    games: 'Spiele',
    settings: 'Optionen',
  },
  tv: {
    start: 'Tippen, um die Show zu starten',
    startHint: 'Ein Tipp schaltet den Ton ein und füllt den Bildschirm',
    logOut: 'Abmelden',
  },
};
