import type { Catalog } from '../en/index.ts';

/** Signing in: the room, then the guest's name and PIN; and the host's "Open room" landing. */
export const login: Catalog['login'] = {
  whichRoom: '¿Qué sala?',
  room: 'Sala',
  roomHint: 'Pídele al anfitrión el nombre de la sala.',
  /** Back to the room step; reads as a button next to the room's name. */
  changeRoom: 'Cambiar de sala',
  findingRoom: 'Buscando la sala…',
  whoIsPlaying: '¿Quién juega?',
  pickYourName: 'Elige tu nombre',
  username: 'Usuario',
  pin: 'PIN',
  askHostPin: 'Pídele el tuyo al anfitrión',
  askHostUsernameAndPin: 'Pídele al anfitrión tu usuario y tu PIN',
  checking: 'Comprobando…',
  letsPlay: '¡A jugar!',
  /** Two guests with the same name are told apart by their usernames. */
  sameName: (name: string, username: string) => `${name} (${username})`,
  adminPortal: '¿Organizas una fiesta? Abre el portal de administración',
  launch: {
    opening: 'Abriendo tu sala…',
    missingPass: 'A este enlace le falta su pase. Abre la sala de nuevo desde el portal de administración.',
    useLoginInstead: 'Iniciar sesión con un PIN',
  },
};
