import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: 'Игры',
  noneTitle: 'Игр пока нет',
  noneBody: 'Ведущий ещё не добавил ни одной мини-игры.',
  filterAll: (count: number) => `Все игры (${count})`,
  filterMine: (count: number) => `Мои игры (${count})`,
  notInAnyTitle: 'Ты пока не участвуешь ни в одной игре',
  notInAnyBody: 'Ведущий выбирает, кто играет в каждой игре. Загляни позже или посмотри все игры.',
  hasVideo: 'Есть видео',
  hasMusic: 'Есть музыка',
  youPlay: 'Ты играешь',
  played: 'Сыграна',
  notFoundTitle: 'Игра не найдена',
  backToGames: 'Назад к играм',
  allGames: 'Все игры',
  hostWillExplain: 'Ведущий сам всё объяснит!',
  whoIsPlaying: 'Кто играет',
  howItWent: 'Как всё прошло',
};
