import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('fr');

export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · Portail d’administration',
  hostHq: 'Portail d’administration',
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
