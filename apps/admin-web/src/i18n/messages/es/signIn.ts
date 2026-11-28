import type { Catalog } from '../en/index.ts';

/** The sign-in page. */
export const signIn: Catalog['signIn'] = {
  /** Why Google sign-in came back without signing anyone in, by the `?signin=` it names. */
  problems: {
    notAllowed: 'Esa cuenta de Google no está en la lista de invitados de este sitio. Pídele a quien lo administra que agregue tu correo.',
    cancelled: 'Se canceló el inicio de sesión. Inténtalo otra vez.',
    failed: 'El inicio de sesión con Google no se completó. Inténtalo de nuevo.',
    unconfigured: 'El inicio de sesión con Google aún no está configurado en este servidor.',
  },
  nothingSetUp: 'Este servidor aún no tiene ninguna forma de iniciar sesión configurada. Consulta docs/google-oauth.md.',
  heading: 'Organiza tu propia fiesta',
  intro: 'Crea una sala, pon a todos en sus teléfonos y dirige el show desde la TV.',
  signIn: 'Iniciar sesión',
  createAccount: 'Crear cuenta',
  email: 'Correo electrónico',
  password: 'Contraseña',
  passwordHint: 'Al menos 8 caracteres.',
  or: 'o',
  withGoogle: 'Iniciar sesión con Google',
};
