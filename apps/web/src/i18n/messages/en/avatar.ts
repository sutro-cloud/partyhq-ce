import { pluralizer } from '../../plural.ts';

const plural = pluralizer('en');

/** The character studio: photo in, cartoon out, plus the reaction faces. The host sees it too. */
export const avatar = {
  photo: 'Photo',
  avatar: 'Avatar',
  drawing: 'Drawing…',
  retakePhoto: 'Retake or replace photo',
  takePhoto: 'Take or upload a photo',
  photoHint: 'A clear, well-lit face works best.',
  fixLabel: 'Anything to fix? (optional)',
  fixHint: 'Told to the AI for this drawing only.',
  fixPlaceholder: 'Her eyes are green',
  drawingAvatar: 'Drawing the avatar…',
  redraw: 'Redraw avatar with AI',
  generate: 'Generate avatar with AI',
  aiOffHost: 'AI avatars are off. Add OPENAI_API_KEY or GEMINI_API_KEY to .env and restart the server. You can still upload a finished avatar below.',
  aiOffPlayer: 'The AI artist is off tonight. You can still upload a picture to use as your character below.',
  needPhotoHost: 'Upload a photo first, then the AI can cartoon it.',
  needPhotoPlayer: 'Snap a selfie first, then the AI turns you into a cartoon.',
  failed: (reason: string) => `The avatar didn't work: ${reason}`,
  useStyleForEveryone: 'Use this style for everyone',
  everyoneCopiesStyle: 'Everyone now copies this style',
  uploadFinished: 'Upload a finished avatar',
  uploadFinishedHint: 'Skip the AI and use your own image.',
  reactionFaces: 'Reaction faces',
  facesCount: (done: number, total: number) => `${done} of ${total}`,
  drawMissing: (count: number) => plural(count, { one: 'Draw # missing face', other: 'Draw # missing faces' }),
  drawingFaces: 'Drawing… faces appear as they finish',
};
