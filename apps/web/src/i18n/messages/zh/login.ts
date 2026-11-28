import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: '去哪个房间？',
  room: '房间',
  roomHint: '向主持人问问房间名。',
  changeRoom: '换个房间',
  findingRoom: '正在找房间…',
  whoIsPlaying: '谁来玩？',
  pickYourName: '选你的名字',
  username: '用户名',
  pin: 'PIN 码',
  askHostPin: '向主持人要你的 PIN 码',
  askHostUsernameAndPin: '向主持人要你的用户名和 PIN 码',
  checking: '检查中…',
  letsPlay: '开玩！',
  sameName: (name: string, username: string) => `${name}（${username}）`,
  adminPortal: '要办派对？打开管理门户',
  launch: {
    opening: '正在打开你的房间…',
    missingPass: '这个链接缺少通行证，请从管理门户重新打开房间。',
    useLoginInstead: '改用 PIN 码登录',
  },
};
