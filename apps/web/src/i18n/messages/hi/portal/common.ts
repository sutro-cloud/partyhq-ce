import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('hi');

export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · एडमिन पोर्टल',
  hostHq: 'एडमिन पोर्टल',
  tryAgain: 'फिर कोशिश करें',
  save: 'सेव करें',
  warmingUp: 'तंदूर गरम हो रहा है…',
  language: 'भाषा',
  allRooms: 'सभी रूम',
  backToRooms: 'अपने रूम पर वापस जाएँ',
  roomName: 'रूम का नाम',
  displayName: 'दिखने वाला नाम',
  username: 'यूज़रनेम',
  players: (n) => plural(n, { one: '# खिलाड़ी', other: '# खिलाड़ी' }),
  teams: (n) => plural(n, { one: '# टीम', other: '# टीमें' }),
  games: (n) => plural(n, { one: '# गेम', other: '# गेम' }),
};
