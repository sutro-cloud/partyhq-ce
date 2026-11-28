import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: 'En direct',
  offline: 'Hors ligne',
  reconnecting: 'Reconnexion',
  editCharacter: 'Modifier ton personnage',
  characterTitle: 'Ton personnage',
  makeCharacter: 'Crée ton personnage',
  noTeamYet: 'Pas encore d’équipe',
  knockedOut: (game: string) => `Tu es éliminé(e) de ${game}`,
  playingNow: (game: string) => `C’est à toi dans ${game} !`,
  sittingOut: (game: string) => `Tu ne joues pas à ${game}`,
  standing: (place: string, points: string) => `${place} · ${points}`,
  standings: 'Classement',
  noTeamsTitle: 'Pas encore d’équipes',
  noTeamsBody: 'L’hôte choisit encore les équipes.',
  happeningNow: 'En ce moment',
  myTeam: 'Mon équipe',
  mySettings: 'Mes réglages',
  you: 'Toi',
};
