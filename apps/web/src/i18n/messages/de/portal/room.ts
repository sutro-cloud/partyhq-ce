import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: 'Party starten',
  openWithHost:
    'Jeder Button öffnet einen neuen Tab, in dem du als {host} angemeldet bist. Auf einem anderen Gerät öffnest du {url} und meldest dich mit dem Raum {room}, dem Benutzernamen {username} und deiner PIN an.',
  openWithoutHost:
    'Jeder Button öffnet einen neuen Tab, in dem du als Host angemeldet bist. Auf einem anderen Gerät öffnest du {url} und meldest dich mit dem Raum {room} und deiner PIN an.',
  guestsOpen: 'Gäste öffnen {url} und geben den Raum {room} ein.',
  copyInvite: 'Einladung kopieren',
  copied: 'Kopiert!',
  invite: (url, room) => `Komm auf die Party unter ${url}: Raum ${room}`,
  renameHint: 'Damit treten Gäste bei. Beim Umbenennen wird niemand abgemeldet, sag ihnen aber den neuen Namen.',
  newPin: 'Neue Host-PIN',
  newPinHint: 'Eine Änderung meldet den Host auf allen Handys und TVs ab.',
  pinPlaceholder: '4 bis 6 Ziffern',
  pinChanged: 'PIN geändert.',
  deleteTitle: 'Diesen Raum löschen',
  deleteBody: 'Spieler, Teams, Spiele, Punkte, Fotos und Avatare sind dann für immer weg, und alle im Raum werden abgemeldet.',
  deleteRoom: 'Raum löschen',
  confirmDelete: (name) => `${name} löschen?`,
  cannotUndo: 'Das lässt sich nicht rückgängig machen.',
};
