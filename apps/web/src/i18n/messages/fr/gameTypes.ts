import type { Catalog } from '../en/index.ts';

export const gameTypes: Catalog['gameTypes'] = {
  countdown: {
    label: 'Compte à rebours',
    timeLabel: 'Durée du compte à rebours',
    summary: 'Le chrono décompte et le jeu se termine à zéro. Touche chaque équipe quand elle a fini.',
  },
  stopwatch: {
    label: 'Chronomètre',
    timeLabel: 'Temps limite',
    summary: 'Le chrono compte depuis zéro et le jeu se termine à la limite de temps. Touche chaque équipe quand elle a fini.',
  },
  guess: {
    label: 'Devine le mot',
    timeLabel: 'Temps par équipe',
    summary:
      'Les équipes jouent à tour de rôle. Tire un mot pour chaque équipe : il s’affiche sur la télé, et son chrono tourne jusqu’à ce qu’elle le devine ou que le temps soit écoulé. La devinette la plus rapide gagne.',
  },
  roundrobin: {
    label: 'Tournoi toutes rondes',
    timeLabel: 'Temps par match',
    summary:
      'Chaque équipe affronte toutes les autres, deux par deux. Touche le gagnant de chaque match ; le plus de victoires prend la 1re place, et les victoires les plus rapides servent de départage.',
  },
  hotpotato: {
    label: 'Patate chaude',
    timeLabel: 'La musique joue jusqu’à',
    summary:
      'Tout le monde joue. La chanson s’arrête à un moment au hasard, au plus tard à cette durée ; touche la personne éliminée, puis reprends. Une équipe est éliminée quand tous ses joueurs le sont, et la dernière équipe en jeu prend la 1re place.',
  },
  randomaction: {
    label: 'Action au hasard',
    timeLabel: 'Durée',
    summary:
      'Tout le monde joue. Touche Montrer une action pour afficher sur la télé une action au hasard de ta liste ; la même peut revenir. Touche la personne éliminée ; une équipe est éliminée quand tous ses joueurs le sont, et la dernière équipe en jeu prend la 1re place.',
  },
};

export const playModes: Catalog['playModes'] = {
  together: { label: 'Tous en même temps', summary: 'Toutes les équipes jouent en même temps contre un seul chrono.' },
  turns: { label: 'Chacun son tour', summary: 'Les équipes jouent à tour de rôle, chacune avec son chrono. Lance chaque tour depuis la télécommande.' },
};

export const rankings: Catalog['rankings'] = {
  'first-wins': { label: 'Le premier à finir gagne', summary: 'La première équipe à finir est 1re, la suivante 2e, et ainsi de suite.' },
  'first-loses': {
    label: 'Le premier à finir perd',
    summary: 'La première équipe à finir (ou à abandonner) est dernière ; les équipes encore en jeu à la fin se partagent la 1re place.',
  },
};
