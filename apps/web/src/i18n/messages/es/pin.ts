import type { Catalog } from '../en/index.ts';

/** Changing your own PIN from Home. */
export const pin: Catalog['pin'] = {
  change: 'Cambiar mi PIN',
  changed: 'PIN cambiado',
  current: 'PIN actual',
  new: 'PIN nuevo',
  newHint: 'De 4 a 6 dígitos.',
  newAgain: 'Repite el PIN nuevo',
  mismatch: 'Los dos PIN nuevos no coinciden.',
  aftermath:
    'Este teléfono sigue con la sesión iniciada; cualquier otro teléfono con tu sesión se cierra. ¿Lo olvidaste? El anfitrión puede ponerte uno nuevo.',
};
