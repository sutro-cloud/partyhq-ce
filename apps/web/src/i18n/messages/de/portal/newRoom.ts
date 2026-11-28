import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: 'Neuer Raum',
  nameHint: 'Damit treten Gäste bei. Buchstaben, Zahlen, Punkte und Bindestriche.',
  checking: 'Prüfe…',
  nameFree: (name) => `${name} ist frei`,
  suggestName: 'Namen vorschlagen',
  youTitle: 'Du im Raum',
  youBody: 'Du bist der Host. Melde dich am Handy oder TV mit dem Raumnamen, deinem Benutzernamen und der PIN dieses Raums an.',
  usernameHint: 'Dein Name in jedem Raum',
  pin: 'PIN',
  pinHint: '4 bis 6 Ziffern',
  makingRoom: 'Der Tisch wird gedeckt…',
  makeRoom: 'Raum anlegen',
};
