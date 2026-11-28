import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('de');

export const common: Catalog['common'] = {
  host: 'Host',
  jumpTo: 'Springe zu',
  appName: 'PlayGiving',
  save: 'Speichern',
  saving: 'Speichert…',
  cancel: 'Abbrechen',
  close: 'Schließen',
  delete: 'Löschen',
  done: 'Fertig',
  edit: 'Bearbeiten',
  back: 'Zurück',
  next: 'Weiter',
  tryAgain: 'Nochmal versuchen',
  loading: 'Lädt…',
  tuningIn: 'Schalten ein…',
  yes: 'Ja',
  no: 'Nein',
  on: 'An',
  off: 'Aus',
  backToLobby: 'Zurück zur Lobby',
  /** "1.", "2.", "3.": a place in a ranking. */
  ordinal: (n) => `${n}.`,
  points: (n) => plural(n, { one: '# Pkt.', other: '# Pkt.' }),
  duration: (seconds) => {
    if (seconds < 60) return `${seconds} Sek.`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} Min. ${rest} Sek.` : `${minutes} Min.`;
  },
  players: (n) => plural(n, { one: '# Spieler', other: '# Spieler' }),
  teams: (n) => plural(n, { one: '# Team', other: '# Teams' }),
  games: (n) => plural(n, { one: '# Spiel', other: '# Spiele' }),
  language: {
    label: 'Sprache',
    followRoom: (name) => `Sprache des Raums (${name})`,
  },
  errors: {
    unreachable: 'Der Party-Server ist nicht erreichbar. Prüf das WLAN.',
    generic: 'Etwas ist schiefgelaufen.',
    status: (status) => `Etwas ist schiefgelaufen (${status}).`,
    contractDrift: 'Der Server hat unerwartet geantwortet. Lade die Seite neu.',
  },
};
