import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: 'Spiele',
  noneTitle: 'Noch keine Spiele',
  noneBody: 'Der Host hat noch keine Minispiele hinzugefügt.',
  filterAll: (count) => `Alle Spiele (${count})`,
  filterMine: (count) => `Meine Spiele (${count})`,
  notInAnyTitle: 'Du bist noch bei keinem Spiel dabei',
  notInAnyBody: 'Der Host legt fest, wer wo mitspielt. Schau später noch mal rein oder sieh dir alle Spiele an.',
  hasVideo: 'Mit Video',
  hasMusic: 'Mit Musik',
  youPlay: 'Du spielst mit',
  played: 'Gespielt',
  notFoundTitle: 'Spiel nicht gefunden',
  backToGames: 'Zurück zu den Spielen',
  allGames: 'Alle Spiele',
  hostWillExplain: 'Der Host erklärt dieses Spiel!',
  whoIsPlaying: 'Wer spielt mit',
  howItWent: 'So lief es',
};
