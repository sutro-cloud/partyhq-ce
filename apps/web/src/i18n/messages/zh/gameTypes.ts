import type { Catalog } from '../en/index.ts';

export const gameTypes: Catalog['gameTypes'] = {
  countdown: {
    label: '倒计时',
    timeLabel: '倒计时时长',
    summary: '计时器倒数，到零游戏结束。每支队伍完成时点一下它。',
  },
  stopwatch: {
    label: '秒表',
    timeLabel: '时间限制',
    summary: '计时器从零开始往上走，到时间限制游戏结束。每支队伍完成时点一下它。',
  },
  guess: {
    label: '猜词',
    timeLabel: '每队用时',
    summary: '队伍轮流上场。给每支队伍抽一个词，显示在电视上，他们的秒表一直走，直到猜出来或时间用完。猜得最快的获胜。',
  },
  roundrobin: {
    label: '循环赛',
    timeLabel: '每场用时',
    summary: '每支队伍都要和其他队伍各打一场，每次两队对阵。点选每场的获胜者；胜场最多的拿第 1 名，胜场相同则比谁赢得更快。',
  },
  hotpotato: {
    label: '烫手山芋',
    timeLabel: '音乐最长播放',
    summary: '人人参加。歌曲会在最长这么久之内的随机时刻停下；点出局的人，然后继续。一支队伍的玩家全部出局才算出局，最后留下的队伍拿第 1 名。',
  },
  randomaction: {
    label: '随机动作',
    timeLabel: '时间',
    summary:
      '人人参加。点“显示动作”，把清单里的随机动作放到电视上，同一个动作可能再次出现。点出局的人；一支队伍的玩家全部出局才算出局，最后留下的队伍拿第 1 名。',
  },
};

export const playModes: Catalog['playModes'] = {
  together: { label: '同时开玩', summary: '所有队伍同时开玩，共用一个计时器。' },
  turns: { label: '轮流上场', summary: '队伍轮流上场，各用各的计时器。每一轮都从遥控器开始。' },
};

export const rankings: Catalog['rankings'] = {
  'first-wins': { label: '先完成者胜', summary: '最先完成的队伍是第 1 名，接着是第 2 名，依此类推。' },
  'first-loses': { label: '先完成者负', summary: '最先完成（或退出）的队伍排最后；到最后还在坚持的队伍并列第 1 名。' },
};
