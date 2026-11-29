import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: '¡Bienvenido a la fiesta!',
  intro: 'Todavía nadie administra esta app. Configura a su administrador: crearás salas, serás el anfitrión de las fiestas y guardarás las claves de IA.',
  step: (n, of) => `Paso ${n} de ${of}`,
  youTitle: '¿Quién eres?',
  youBody:
    'Eres el anfitrión en cada sala que creas, así que también juegas. Los invitados ven tu nombre para mostrar en la TV. Inicias sesión aquí, y en el juego desde tu teléfono o la TV, con tu nombre de usuario.',
  usernameHint: 'Solo tuyo, y no se puede cambiar después.',
  confirmPassword: 'Repite la contraseña',
  passwordsDiffer: 'Las dos contraseñas no coinciden.',
  next: 'Siguiente',
  back: 'Atrás',
  keysTitle: 'Claves de IA',
  keysBody: 'Activan las funciones de IA. Las dos son opcionales y puedes agregarlas o cambiarlas cuando quieras en Claves de IA.',
  finishing: 'Poniendo la mesa…',
  finish: 'Terminar la configuración',
  skipKeys: 'Terminar sin claves',
};
