import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: 'Таблица лидеров',
  playedOf: (played: number, total: number) => `Сыграно ${played} из ${total}`,
  noTeamsTitle: 'Команд пока нет',
  noTeamsBody: 'Очки появятся, когда выберут команды.',
  gamesWon: 'Выигранные игры',
  wonGame: (game: string) => `Победа в игре «${game}»`,
};
