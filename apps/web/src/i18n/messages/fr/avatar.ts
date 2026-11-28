import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('fr');

export const avatar: Catalog['avatar'] = {
  photo: 'Photo',
  avatar: 'Avatar',
  drawing: 'Dessin en cours…',
  retakePhoto: 'Reprendre ou remplacer la photo',
  takePhoto: 'Prendre ou envoyer une photo',
  photoHint: 'Un visage net et bien éclairé donne les meilleurs résultats.',
  fixLabel: 'Quelque chose à corriger ? (facultatif)',
  fixHint: 'Dit à l’IA pour ce dessin seulement.',
  fixPlaceholder: 'Elle a les yeux verts',
  drawingAvatar: 'Dessin de l’avatar…',
  redraw: 'Redessiner l’avatar avec l’IA',
  generate: 'Générer l’avatar avec l’IA',
  aiOffHost: 'Les avatars IA sont désactivés. Ajoute OPENAI_API_KEY ou GEMINI_API_KEY dans .env et redémarre le serveur. Tu peux toujours envoyer un avatar terminé ci-dessous.',
  aiOffPlayer: 'L’artiste IA est en congé ce soir. Tu peux toujours envoyer une image à utiliser comme personnage ci-dessous.',
  needPhotoHost: 'Envoie d’abord une photo, l’IA pourra ensuite la transformer en dessin animé.',
  needPhotoPlayer: 'Prends d’abord un selfie, l’IA te transformera ensuite en personnage de dessin animé.',
  failed: (reason: string) => `L’avatar n’a pas fonctionné : ${reason}`,
  useStyleForEveryone: 'Utiliser ce style pour tout le monde',
  everyoneCopiesStyle: 'Tout le monde copie désormais ce style',
  uploadFinished: 'Envoyer un avatar terminé',
  uploadFinishedHint: 'Oublie l’IA et utilise ta propre image.',
  reactionFaces: 'Visages de réaction',
  facesCount: (done: number, total: number) => `${done} sur ${total}`,
  drawMissing: (count: number) => plural(count, { one: 'Dessiner # visage manquant', other: 'Dessiner # visages manquants' }),
  drawingFaces: 'Dessin en cours… les visages apparaissent à mesure',
};
