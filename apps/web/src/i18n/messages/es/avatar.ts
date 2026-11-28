import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('es');

/** The character studio: photo in, cartoon out, plus the reaction faces. The host sees it too. */
export const avatar: Catalog['avatar'] = {
  photo: 'Foto',
  avatar: 'Avatar',
  drawing: 'Dibujando…',
  retakePhoto: 'Tomar otra foto o reemplazarla',
  takePhoto: 'Tomar o subir una foto',
  photoHint: 'Funciona mejor un rostro claro y bien iluminado.',
  fixLabel: '¿Algo que corregir? (opcional)',
  fixHint: 'Se le dice a la IA solo para este dibujo.',
  fixPlaceholder: 'Tiene los ojos verdes',
  drawingAvatar: 'Dibujando el avatar…',
  redraw: 'Redibujar avatar con IA',
  generate: 'Generar avatar con IA',
  aiOffHost: 'Los avatares con IA están desactivados. Agrega OPENAI_API_KEY o GEMINI_API_KEY al archivo .env y reinicia el servidor. Aun así, abajo puedes subir un avatar ya hecho.',
  aiOffPlayer: 'El artista de IA no está disponible esta noche. Aun así, abajo puedes subir una imagen para usarla como tu personaje.',
  needPhotoHost: 'Sube primero una foto y luego la IA la convierte en caricatura.',
  needPhotoPlayer: 'Primero tómate una selfie y luego la IA te convierte en caricatura.',
  failed: (reason: string) => `El avatar no salió bien: ${reason}`,
  useStyleForEveryone: 'Usar este estilo para todos',
  everyoneCopiesStyle: 'Ahora todos copian este estilo',
  uploadFinished: 'Subir un avatar ya hecho',
  uploadFinishedHint: 'Sáltate la IA y usa tu propia imagen.',
  reactionFaces: 'Caras de reacción',
  facesCount: (done: number, total: number) => `${done} de ${total}`,
  drawMissing: (count: number) => plural(count, { one: 'Dibujar # cara que falta', other: 'Dibujar # caras que faltan' }),
  drawingFaces: 'Dibujando… las caras aparecen al terminar',
};
