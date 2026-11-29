import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: 'Tes salles',
  newRoom: 'Nouvelle salle',
  finding: 'Recherche de tes salles…',
  emptyTitle: 'Pas encore de salles',
  emptyBody: 'Une salle, c’est une fête : ses joueurs, ses équipes, ses jeux et ses scores. Crée-en une, puis envoie son nom à tout le monde.',
  makeFirst: 'Crée ta première salle',
  demoRoom: 'Essayer une salle de démo',
  makingDemo: 'Préparation de la démo…',
  demoHint: 'Ou essaie une salle de démo : trois équipes de joueurs inventés et dix jeux prêts à jouer. Tous les codes PIN sont 1234.',
  madeOn: (date: string) => `Créée le ${date}`,
  manage: 'Gérer',
  guestsJoin: 'Les invités rejoignent sur {url} avec la salle {room}',
  gamesPlayed: (n: number) => `${n} joué(s)`,
  openTv: 'Ouvrir la télé',
  openGameRoom: 'Ouvrir la salle de jeu',
};
