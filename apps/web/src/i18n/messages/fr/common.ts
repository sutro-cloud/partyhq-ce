import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('fr');

export const common: Catalog['common'] = {
  host: 'Hôte',
  jumpTo: 'Aller à',
  appName: 'PlayGiving',
  save: 'Enregistrer',
  saving: 'Enregistrement…',
  cancel: 'Annuler',
  close: 'Fermer',
  delete: 'Supprimer',
  done: 'Terminé',
  edit: 'Modifier',
  back: 'Retour',
  next: 'Suivant',
  tryAgain: 'Réessayer',
  loading: 'Chargement…',
  tuningIn: 'Connexion en cours…',
  yes: 'Oui',
  no: 'Non',
  on: 'Activé',
  off: 'Désactivé',
  backToLobby: 'Retour au salon',
  /** "1er", "2e", "3e": a place in a ranking. */
  ordinal: (n: number) => (n === 1 ? '1er' : `${n}e`),
  points: (n: number) => plural(n, { one: '# pt', other: '# pts' }),
  duration: (seconds: number) => {
    if (seconds < 60) return `${seconds} s`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
  },
  players: (n: number) => plural(n, { one: '# joueur', other: '# joueurs' }),
  teams: (n: number) => plural(n, { one: '# équipe', other: '# équipes' }),
  games: (n: number) => plural(n, { one: '# jeu', other: '# jeux' }),
  language: {
    label: 'Langue',
    followRoom: (name: string) => `Langue de la salle (${name})`,
  },
  errors: {
    unreachable: 'Impossible de joindre le serveur de la fête. Vérifie le Wi-Fi.',
    generic: 'Un problème est survenu.',
    status: (status: number) => `Un problème est survenu (${status}).`,
    contractDrift: 'Le serveur a envoyé une réponse inattendue. Recharge la page.',
  },
};
