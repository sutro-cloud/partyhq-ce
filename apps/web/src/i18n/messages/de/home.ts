import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: 'Live',
  offline: 'Offline',
  reconnecting: 'Verbindet neu',
  editCharacter: 'Deine Figur bearbeiten',
  characterTitle: 'Deine Figur',
  makeCharacter: 'Deine Figur erstellen',
  noTeamYet: 'Noch kein Team',
  knockedOut: (game) => `Du bist bei ${game} raus`,
  playingNow: (game) => `Du bist dran bei ${game}!`,
  sittingOut: (game) => `Du setzt bei ${game} aus`,
  standing: (place, points) => `${place} Platz · ${points}`,
  standings: 'Rangliste',
  noTeamsTitle: 'Noch keine Teams',
  noTeamsBody: 'Der Host stellt die Teams noch zusammen.',
  happeningNow: 'Gerade live',
  myTeam: 'Mein Team',
  mySettings: 'Meine Einstellungen',
  you: 'Du',
};
