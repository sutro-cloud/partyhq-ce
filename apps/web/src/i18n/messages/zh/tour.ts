import type { Catalog } from '../en/index.ts';

export const tour: Catalog['tour'] = {
  heading: '用手机一起玩',
  phoneFrameTitle: '客人手机上的应用',
  steps: {
    join: {
      title: '加入派对',
      caption: (info: { address: string | null; room: string | null; pickName: boolean }) =>
        `${info.address ? `用手机打开 ${info.address}` : '用手机打开游戏'}，输入房间名${info.room ? `（${info.room}）` : ''}，再${info.pickName ? '选你的名字' : '输入你的用户名'}和 PIN 码。`,
    },
    react: {
      title: '在电视上表态',
      caption: '在首页点一个表情，你的角色就会在电视上蹦出来。先打几个字，角色还会替你喊出来。',
    },
    games: {
      title: '看看有哪些游戏',
      caption: '“游戏”页列出了所有游戏：谁来玩、怎么玩，还有讲解视频。',
    },
    scores: {
      title: '追踪比分',
      caption: '“积分”页显示每支队伍的得分和谁领先，每玩完一个游戏就更新。',
    },
    celebrate: {
      title: '来个超级庆祝',
      caption: '描述一个场景，选一两个角色，AI 就会做一段由他们主演的短视频。做好后，发送到电视上。',
    },
  },
  shout: {
    forTeam: (team: string) => `${team}加油！`,
    noTeam: '史上最棒的派对！',
  },
  examples: {
    solo: { label: '一个角色', prompt: '亚历杭德拉在南瓜派上跳舞' },
    duo: { label: '两个角色', prompt: '达里奥嘲笑乔纳森赢了翻瓶挑战' },
  },
  exampleVideoLabel: (prompt: string) => `超级庆祝示例：${prompt}`,
  phone: {
    lookAtTv: '看电视',
    lookAtTvHint: '电视正在一步一步演示怎么用这个应用。',
  },
};
