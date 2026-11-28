import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: '游戏',
  noneTitle: '还没有游戏',
  noneBody: '主持人还没添加任何小游戏。',
  filterAll: (count: number) => `全部游戏（${count}）`,
  filterMine: (count: number) => `我的游戏（${count}）`,
  notInAnyTitle: '你还没被分到任何游戏',
  notInAnyBody: '每个游戏由主持人指定谁来玩。晚点再来看看，或者先看看全部游戏。',
  hasVideo: '有视频',
  hasMusic: '有音乐',
  youPlay: '你来玩',
  played: '已玩过',
  notFoundTitle: '找不到这个游戏',
  backToGames: '返回游戏列表',
  allGames: '全部游戏',
  hostWillExplain: '主持人会给大家讲解！',
  whoIsPlaying: '谁来玩',
  howItWent: '战况如何',
};
