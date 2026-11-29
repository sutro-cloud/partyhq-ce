import type { Catalog } from '../en/index.ts';

export const tour: Catalog['tour'] = {
  heading: 'Joue avec ton téléphone',
  phoneFrameTitle: 'L’appli sur le téléphone d’un invité',
  steps: {
    join: {
      title: 'Rejoins la fête',
      caption: (info: { address: string | null; room: string | null; pickName: boolean }) =>
        `${info.address ? `Ouvre ${info.address} sur ton téléphone` : 'Ouvre le jeu sur ton téléphone'}, tape le nom de la salle${info.room ? ` (${info.room})` : ''}, puis ${info.pickName ? 'choisis ton nom' : 'ton nom d’utilisateur'} et ton PIN.`,
    },
    react: {
      title: 'Réagis sur la télé',
      caption: 'Touche un visage sur l’accueil et ton personnage surgit ici, sur la télé. Tape d’abord quelques mots, et ton personnage les crie.',
    },
    games: {
      title: 'Découvre les jeux',
      caption: 'L’onglet Jeux les montre tous : qui joue, comment jouer, et la vidéo qui explique.',
    },
    scores: {
      title: 'Suis les scores',
      caption: 'Scores affiche les points de chaque équipe et qui est en tête, mis à jour après chaque jeu.',
    },
    celebrate: {
      title: 'Fais une super célébration',
      caption:
        'Décris une scène, choisis un ou deux personnages, et l’IA crée une courte vidéo avec eux en vedettes. Quand elle est prête, envoie-la sur la télé.',
    },
  },
  shout: {
    forTeam: (team: string) => `Allez ${team} !`,
    noTeam: 'La meilleure fête du monde !',
  },
  examples: {
    solo: { label: 'Un personnage', prompt: 'Alexandre qui danse sur une tarte à la citrouille' },
    duo: { label: 'Deux personnages', prompt: 'Léa qui nargue Jonathan parce qu’il a gagné au bottle flip' },
  },
  exampleVideoLabel: (prompt: string) => `Un exemple de super célébration : ${prompt}`,
  phone: {
    lookAtTv: 'Regarde la télé',
    lookAtTvHint: 'Elle te montre comment utiliser l’appli, un toucher à la fois.',
  },
};
