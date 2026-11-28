import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('de');

export const avatar: Catalog['avatar'] = {
  photo: 'Foto',
  avatar: 'Avatar',
  drawing: 'Zeichnet…',
  retakePhoto: 'Foto neu aufnehmen oder ersetzen',
  takePhoto: 'Foto aufnehmen oder hochladen',
  photoHint: 'Ein klares, gut beleuchtetes Gesicht klappt am besten.',
  fixLabel: 'Soll etwas anders werden? (optional)',
  fixHint: 'Wird der KI nur für diese Zeichnung gesagt.',
  fixPlaceholder: 'Ihre Augen sind grün',
  drawingAvatar: 'Avatar wird gezeichnet…',
  redraw: 'Avatar mit KI neu zeichnen',
  generate: 'Avatar mit KI erstellen',
  aiOffHost: 'KI-Avatare sind aus. Trag OPENAI_API_KEY oder GEMINI_API_KEY in die .env ein und starte den Server neu. Unten kannst du trotzdem einen fertigen Avatar hochladen.',
  aiOffPlayer: 'Der KI-Künstler hat heute Abend frei. Unten kannst du trotzdem ein Bild als deine Figur hochladen.',
  needPhotoHost: 'Lade zuerst ein Foto hoch, dann kann die KI einen Cartoon daraus machen.',
  needPhotoPlayer: 'Mach zuerst ein Selfie, dann macht die KI einen Cartoon aus dir.',
  failed: (reason) => `Der Avatar hat nicht geklappt: ${reason}`,
  useStyleForEveryone: 'Diesen Stil für alle nehmen',
  everyoneCopiesStyle: 'Alle übernehmen jetzt diesen Stil',
  uploadFinished: 'Fertigen Avatar hochladen',
  uploadFinishedHint: 'Ohne KI, mit deinem eigenen Bild.',
  reactionFaces: 'Reaktionsgesichter',
  facesCount: (done, total) => `${done} von ${total}`,
  drawMissing: (count) => plural(count, { one: '# fehlendes Gesicht zeichnen', other: '# fehlende Gesichter zeichnen' }),
  drawingFaces: 'Zeichnet… Gesichter erscheinen, sobald sie fertig sind',
};
