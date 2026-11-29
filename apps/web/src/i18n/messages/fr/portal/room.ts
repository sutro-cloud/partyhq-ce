import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: 'Lancer la fête',
  openWithHost:
    'Chaque bouton ouvre un nouvel onglet connecté en tant que {host}. Sur un autre appareil, ouvre {url} et connecte-toi avec la salle {room}, le nom d’utilisateur {username} et ton PIN.',
  openWithoutHost:
    'Chaque bouton ouvre un nouvel onglet connecté en tant qu’hôte. Sur un autre appareil, ouvre {url} et connecte-toi avec la salle {room} et ton PIN.',
  guestsOpen: 'Les invités ouvrent {url} et tapent la salle {room}.',
  copyInvite: 'Copier l’invitation',
  copied: 'Copié !',
  invite: (url: string, room: string) => `Rejoins la fête sur ${url} : salle ${room}`,
  renameHint: 'Les invités le tapent pour rejoindre. Renommer ne déconnecte personne, mais préviens-les du nouveau nom.',
  newPin: 'Nouveau PIN de l’hôte',
  newPinHint: 'Le changer déconnecte l’hôte sur tous les téléphones et toutes les télés.',
  pinPlaceholder: '4 à 6 chiffres',
  pinChanged: 'PIN modifié.',
  deleteTitle: 'Supprimer cette salle',
  deleteBody: 'Ses joueurs, équipes, jeux, scores, photos et avatars disparaissent pour de bon, et tous ceux qui y sont sont déconnectés.',
  deleteRoom: 'Supprimer la salle',
  confirmDelete: (name: string) => `Supprimer ${name} ?`,
  cannotUndo: 'Cette action est irréversible.',
};
