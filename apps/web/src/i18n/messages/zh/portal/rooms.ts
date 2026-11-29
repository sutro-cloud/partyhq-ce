import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: '你的房间',
  newRoom: '新房间',
  finding: '正在找你的房间…',
  emptyTitle: '还没有房间',
  emptyBody: '一个房间就是一场派对：有它的玩家、队伍、游戏和积分。创建一个，然后把房间名告诉大家。',
  makeFirst: '创建你的第一个房间',
  demoRoom: '试试演示房间',
  makingDemo: '正在准备演示…',
  demoHint: '或者试试演示房间：三支由虚构玩家组成的队伍和十个可以直接玩的游戏。所有 PIN 都是 1234。',
  madeOn: (date: string) => `创建于 ${date}`,
  manage: '管理',
  guestsJoin: '客人访问 {url}，输入房间 {room} 加入',
  gamesPlayed: (n: number) => `已玩 ${n} 个`,
  openTv: '打开电视',
  openGameRoom: '打开游戏房间',
};
