import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: '排行榜',
  playedOf: (played: number, total: number) => `已玩 ${played}/${total}`,
  noTeamsTitle: '还没有队伍',
  noTeamsBody: '分好队之后，积分就会出现在这里。',
  gamesWon: '获胜场数',
  wonGame: (game: string) => `赢下了${game}`,
};
