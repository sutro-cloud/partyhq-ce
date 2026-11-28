import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: 'Accueil',
    games: 'Jeux',
    scores: 'Scores',
    host: 'Hôte',
    logOut: 'Quitter',
  },
  mainNav: 'Principale',
  logOutConfirm: {
    title: 'Se déconnecter ?',
    body: 'Il te faudra ton nom d’utilisateur et ton PIN pour revenir.',
    confirm: 'Se déconnecter',
  },
  hostNav: {
    label: 'Hôte',
    remote: 'Régie',
    players: 'Joueurs',
    teams: 'Équipes',
    games: 'Jeux',
    settings: 'Réglages',
  },
  tv: {
    start: 'Touche pour lancer le spectacle',
    startHint: 'Un seul toucher active le son et passe en plein écran',
    logOut: 'Se déconnecter',
  },
};
