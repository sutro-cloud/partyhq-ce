import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('fr');

export const common: Catalog['common'] = {
  pageTitle: 'The Hunger Games · QG de l’hôte',
  hostHq: 'QG de l’hôte',
  tryAgain: 'Réessayer',
  save: 'Enregistrer',
  warmingUp: 'On préchauffe le four…',
  language: 'Langue',
  allRooms: 'Toutes les salles',
  backToRooms: 'Retour à tes salles',
  roomName: 'Nom de la salle',
  displayName: 'Nom affiché',
  username: 'Nom d’utilisateur',
  players: (n: number) => plural(n, { one: '# joueur', other: '# joueurs' }),
  teams: (n: number) => plural(n, { one: '# équipe', other: '# équipes' }),
  games: (n: number) => plural(n, { one: '# jeu', other: '# jeux' }),
};
