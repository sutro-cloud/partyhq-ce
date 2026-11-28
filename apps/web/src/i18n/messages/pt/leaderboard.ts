import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: 'Placar',
  playedOf: (played, total) => `${played} de ${total} jogados`,
  noTeamsTitle: 'Ainda sem equipes',
  noTeamsBody: 'O placar aparece quando as equipes forem escolhidas.',
  gamesWon: 'Jogos vencidos',
  wonGame: (game) => `Venceu ${game}`,
};
