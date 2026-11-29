import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** One room's page: opening it, renaming it, changing the host PIN, deleting it. */
export const room: Catalog['room'] = {
  startParty: 'Empezar la fiesta',
  /** Bold `{host}`, `{url}`, `{room}`, `{username}`. */
  openWithHost:
    'Cada botón abre una pestaña nueva con la sesión de {host}. En otro dispositivo, abre {url} e inicia sesión con la sala {room}, el usuario {username} y tu PIN.',
  /** Bold `{url}` and `{room}`. */
  openWithoutHost:
    'Cada botón abre una pestaña nueva con la sesión del anfitrión. En otro dispositivo, abre {url} e inicia sesión con la sala {room} y tu PIN.',
  /** Bold `{url}` and `{room}`. */
  guestsOpen: 'Los invitados abren {url} y escriben la sala {room}.',
  copyInvite: 'Copiar invitación',
  copied: '¡Copiado!',
  /** The text copied for guests. */
  invite: (url: string, room: string) => `Únete a la fiesta en ${url}: sala ${room}`,
  renameHint: 'Los invitados lo escriben para unirse. Cambiar el nombre no cierra la sesión de nadie, pero avísales del nombre nuevo.',
  newPin: 'PIN nuevo del anfitrión',
  newPinHint: 'Al cambiarlo, se cierra la sesión del anfitrión en todos los teléfonos y TV.',
  pinPlaceholder: 'De 4 a 6 dígitos',
  pinChanged: 'PIN cambiado.',
  deleteTitle: 'Eliminar esta sala',
  deleteBody: 'Sus jugadores, equipos, juegos, puntajes, fotos y avatares se pierden para siempre, y se cierra la sesión de todos los que estén en ella.',
  deleteRoom: 'Eliminar sala',
  confirmDelete: (name: string) => `¿Eliminar ${name}?`,
  cannotUndo: 'Esto no se puede deshacer.',
};
