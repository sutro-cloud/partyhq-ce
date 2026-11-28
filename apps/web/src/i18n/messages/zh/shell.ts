import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: '首页',
    games: '游戏',
    scores: '积分',
    host: '主持人',
    logOut: '退出登录',
  },
  mainNav: '主导航',
  logOutConfirm: {
    title: '退出登录？',
    body: '再次进入需要用户名和 PIN 码。',
    confirm: '退出登录',
  },
  hostNav: {
    label: '主持人',
    remote: '遥控器',
    players: '玩家',
    teams: '队伍',
    games: '游戏',
    settings: '设置',
  },
  tv: {
    start: '点一下，开演！',
    startHint: '点一下就能开声音并全屏',
    logOut: '退出登录',
  },
};
