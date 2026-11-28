import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: 'Início',
    games: 'Jogos',
    scores: 'Placar',
    host: 'Anfitrião',
    logOut: 'Sair',
  },
  mainNav: 'Principal',
  logOutConfirm: {
    title: 'Sair?',
    body: 'Você vai precisar do seu usuário e do PIN para entrar de novo.',
    confirm: 'Sair',
  },
  hostNav: {
    label: 'Anfitrião',
    remote: 'Controle',
    players: 'Jogadores',
    teams: 'Equipes',
    games: 'Jogos',
    settings: 'Ajustes',
  },
  tv: {
    start: 'Toque para começar o show',
    startHint: 'Um toque liga o som e abre a tela cheia',
    logOut: 'Sair',
  },
};
