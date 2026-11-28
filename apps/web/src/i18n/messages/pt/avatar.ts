import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('pt');

export const avatar: Catalog['avatar'] = {
  photo: 'Foto',
  avatar: 'Avatar',
  drawing: 'Desenhando…',
  retakePhoto: 'Tirar outra foto ou trocar',
  takePhoto: 'Tirar ou enviar uma foto',
  photoHint: 'Um rosto nítido e bem iluminado funciona melhor.',
  fixLabel: 'Algo para corrigir? (opcional)',
  fixHint: 'Dito à IA só para este desenho.',
  fixPlaceholder: 'Os olhos dela são verdes',
  drawingAvatar: 'Desenhando o avatar…',
  redraw: 'Redesenhar o avatar com IA',
  generate: 'Gerar avatar com IA',
  aiOffHost: 'Os avatares de IA estão desligados. Adicione OPENAI_API_KEY ou GEMINI_API_KEY ao .env e reinicie o servidor. Você ainda pode enviar um avatar pronto logo abaixo.',
  aiOffPlayer: 'O artista de IA está de folga hoje. Você ainda pode enviar uma imagem para ser seu personagem logo abaixo.',
  needPhotoHost: 'Envie uma foto primeiro, e a IA transforma em desenho.',
  needPhotoPlayer: 'Tire uma selfie primeiro, e a IA transforma você num desenho.',
  failed: (reason) => `O avatar não saiu: ${reason}`,
  useStyleForEveryone: 'Usar este estilo para todo mundo',
  everyoneCopiesStyle: 'Agora todo mundo copia este estilo',
  uploadFinished: 'Enviar um avatar pronto',
  uploadFinishedHint: 'Pule a IA e use a sua própria imagem.',
  reactionFaces: 'Caras de reação',
  facesCount: (done, total) => `${done} de ${total}`,
  drawMissing: (count) => plural(count, { one: 'Desenhar # cara que falta', other: 'Desenhar # caras que faltam' }),
  drawingFaces: 'Desenhando… as caras aparecem conforme ficam prontas',
};
