import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** Making a room. */
export const newRoom: Catalog['newRoom'] = {
  title: 'Nueva sala',
  nameHint: 'Los invitados lo escriben para unirse. Letras, números, puntos y guiones.',
  checking: 'Comprobando…',
  nameFree: (name: string) => `${name} está libre`,
  suggestName: 'Sugerir un nombre',
  youTitle: 'Tú, en la sala',
  youBody: 'Eres el anfitrión. Inicia sesión desde tu teléfono o la TV con el nombre de la sala, tu usuario y el PIN de esta sala.',
  usernameHint: 'El tuyo en todas las salas',
  pin: 'PIN',
  pinHint: 'De 4 a 6 dígitos',
  makingRoom: 'Poniendo la mesa…',
  makeRoom: 'Crear la sala',
};
