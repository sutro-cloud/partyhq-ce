import { pluralizer } from '../../plural.ts';
import type { Catalog } from '../en/index.ts';

const plural = pluralizer('zh-CN');

export const common: Catalog['common'] = {
  host: '主持人',
  jumpTo: '跳转到',
  appName: 'PlayGiving',
  save: '保存',
  saving: '保存中…',
  cancel: '取消',
  close: '关闭',
  delete: '删除',
  done: '完成',
  edit: '编辑',
  back: '返回',
  next: '下一步',
  tryAgain: '再试一次',
  loading: '加载中…',
  tuningIn: '正在连线…',
  yes: '是',
  no: '否',
  on: '开',
  off: '关',
  backToLobby: '回到大厅',
  ordinal: (n: number) => `第${n}名`,
  points: (n: number) => plural(n, { other: '#分' }),
  duration: (seconds: number) => {
    if (seconds < 60) return `${seconds}秒`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes}分${rest}秒` : `${minutes}分钟`;
  },
  players: (n: number) => plural(n, { other: '#名玩家' }),
  teams: (n: number) => plural(n, { other: '#支队伍' }),
  games: (n: number) => plural(n, { other: '#个游戏' }),
  language: {
    label: '语言',
    followRoom: (name: string) => `跟随房间语言（${name}）`,
  },
  errors: {
    unreachable: '连不上派对服务器，请检查 Wi-Fi。',
    generic: '出错了。',
    status: (status: number) => `出错了（${status}）。`,
    contractDrift: '服务器返回了意料之外的内容，请刷新页面。',
  },
};
