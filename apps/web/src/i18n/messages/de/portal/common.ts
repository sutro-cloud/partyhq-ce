import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('de');

export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · Admin-Portal',
  hostHq: 'Admin-Portal',
  tryAgain: 'Nochmal versuchen',
  save: 'Speichern',
  warmingUp: 'Der Ofen heizt vor…',
  language: 'Sprache',
  allRooms: 'Alle Räume',
  backToRooms: 'Zurück zu deinen Räumen',
  roomName: 'Raumname',
  displayName: 'Anzeigename',
  username: 'Benutzername',
  players: (n) => plural(n, { one: '# Spieler', other: '# Spieler' }),
  teams: (n) => plural(n, { one: '# Team', other: '# Teams' }),
  games: (n) => plural(n, { one: '# Spiel', other: '# Spiele' }),
};
