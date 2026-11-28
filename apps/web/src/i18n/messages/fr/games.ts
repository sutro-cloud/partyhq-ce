import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: 'Jeux',
  noneTitle: 'Pas encore de jeux',
  noneBody: 'L’hôte n’a ajouté aucun mini-jeu.',
  filterAll: (count: number) => `Tous les jeux (${count})`,
  filterMine: (count: number) => `Mes jeux (${count})`,
  notInAnyTitle: 'Tu ne participes à aucun jeu pour l’instant',
  notInAnyBody: 'L’hôte choisit qui joue à chaque jeu. Reviens plus tard, ou regarde tous les jeux.',
  hasVideo: 'Avec vidéo',
  hasMusic: 'Avec musique',
  youPlay: 'Tu joues',
  played: 'Joué',
  notFoundTitle: 'Jeu introuvable',
  backToGames: 'Retour aux jeux',
  allGames: 'Tous les jeux',
  hostWillExplain: 'L’hôte t’expliquera celui-là !',
  whoIsPlaying: 'Qui joue',
  howItWent: 'Comment ça s’est passé',
};
