import { pluralizer } from '../../../plural.ts';
import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

const plural = pluralizer('zh-CN');

export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · 管理门户',
  hostHq: '管理门户',
  tryAgain: '再试一次',
  save: '保存',
  warmingUp: '正在预热烤箱…',
  language: '语言',
  allRooms: '全部房间',
  backToRooms: '返回你的房间',
  roomName: '房间名',
  displayName: '显示名称',
  username: '用户名',
  players: (n: number) => plural(n, { other: '#名玩家' }),
  teams: (n: number) => plural(n, { other: '#支队伍' }),
  games: (n: number) => plural(n, { other: '#个游戏' }),
};
