import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: 'Quelle salle ?',
  room: 'Salle',
  roomHint: 'Demande le nom de la salle à l’hôte.',
  changeRoom: 'Changer de salle',
  findingRoom: 'Recherche de la salle…',
  whoIsPlaying: 'Qui joue ?',
  pickYourName: 'Choisis ton nom',
  username: 'Nom d’utilisateur',
  pin: 'PIN',
  askHostPin: 'Demande le tien à l’hôte',
  askHostUsernameAndPin: 'Demande ton nom d’utilisateur et ton PIN à l’hôte',
  checking: 'Vérification…',
  letsPlay: 'On joue !',
  sameName: (name: string, username: string) => `${name} (${username})`,
  adminPortal: 'Tu organises une fête ? Ouvre le portail d’administration',
  launch: {
    opening: 'Ouverture de ta salle…',
    missingPass: 'Il manque le laissez-passer dans ce lien. Rouvre la salle depuis le portail d’administration.',
    useLoginInstead: 'Se connecter avec un PIN',
  },
};
