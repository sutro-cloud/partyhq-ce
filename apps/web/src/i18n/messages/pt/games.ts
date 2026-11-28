import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: 'Jogos',
  noneTitle: 'Ainda sem jogos',
  noneBody: 'O anfitrião ainda não adicionou nenhum minijogo.',
  filterAll: (count) => `Todos os jogos (${count})`,
  filterMine: (count) => `Meus jogos (${count})`,
  notInAnyTitle: 'Você ainda não está em nenhum jogo',
  notInAnyBody: 'O anfitrião escolhe quem joga cada jogo. Volte mais tarde ou dê uma olhada em todos os jogos.',
  hasVideo: 'Tem vídeo',
  hasMusic: 'Tem música',
  youPlay: 'Você joga',
  played: 'Já jogado',
  notFoundTitle: 'Jogo não encontrado',
  backToGames: 'Voltar aos jogos',
  allGames: 'Todos os jogos',
  hostWillExplain: 'O anfitrião vai explicar este!',
  whoIsPlaying: 'Quem joga',
  howItWent: 'Como foi',
};
