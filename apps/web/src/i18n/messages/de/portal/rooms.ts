import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: 'Deine Räume',
  newRoom: 'Neuer Raum',
  finding: 'Deine Räume werden gesucht…',
  emptyTitle: 'Noch keine Räume',
  emptyBody: 'Ein Raum ist eine Party: mit Spielern, Teams, Spielen und Punkten. Leg einen an und schick allen seinen Namen.',
  makeFirst: 'Ersten Raum anlegen',
  madeOn: (date) => `Angelegt am ${date}`,
  manage: 'Verwalten',
  guestsJoin: 'Gäste treten unter {url} mit dem Raum {room} bei',
  gamesPlayed: (n) => `${n} gespielt`,
  openTv: 'TV öffnen',
  hostRemote: 'Host-Fernbedienung',
};
