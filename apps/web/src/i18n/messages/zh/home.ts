import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: '直播中',
  offline: '已离线',
  reconnecting: '重新连接中',
  editCharacter: '编辑你的角色',
  characterTitle: '你的角色',
  makeCharacter: '创建你的角色',
  noTeamYet: '还没有队伍',
  knockedOut: (game: string) => `你在${game}中出局了`,
  playingNow: (game: string) => `轮到你玩${game}了！`,
  sittingOut: (game: string) => `这轮${game}你先歇着`,
  standing: (place: string, points: string) => `${place} · ${points}`,
  standings: '排名',
  noTeamsTitle: '还没有队伍',
  noTeamsBody: '主持人还在分队呢。',
  happeningNow: '正在进行',
  myTeam: '我的队伍',
  mySettings: '我的设置',
  you: '你',
};
