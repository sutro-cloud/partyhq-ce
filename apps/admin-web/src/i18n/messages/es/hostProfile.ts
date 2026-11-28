import type { Catalog } from '../en/index.ts';

/** Asked once, before the account's first room: who the host is in every room they make. */
export const hostProfile: Catalog['hostProfile'] = {
  title: 'Primero, ¿quién eres en la fiesta?',
  body: 'Eres el anfitrión en cada sala que crees, así que también juegas. Los invitados ven tu nombre visible en la TV y en el marcador. Inicias sesión en el juego desde tu teléfono o la TV con tu usuario, el nombre de la sala y el PIN de la sala.',
  usernameHint: 'Es solo tuyo, igual en todas las salas, y no se puede cambiar después.',
  next: 'Siguiente: la sala',
};
