import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: '开派对',
  openWithHost: '每个按钮都会在新标签页里以{host}的身份登录。在其他设备上，请打开 {url}，用房间 {room}、用户名 {username} 和你的 PIN 码登录。',
  openWithoutHost: '每个按钮都会在新标签页里以主持人身份登录。在其他设备上，请打开 {url}，用房间 {room} 和你的 PIN 码登录。',
  guestsOpen: '客人打开 {url}，输入房间 {room}。',
  copyInvite: '复制邀请',
  copied: '已复制！',
  invite: (url: string, room: string) => `来参加派对：${url}，房间 ${room}`,
  renameHint: '客人输入它来加入。改名不会让任何人退出登录，但请告诉大家新名字。',
  newPin: '新的主持人 PIN 码',
  newPinHint: '修改后，主持人在所有手机和电视上都会退出登录。',
  pinPlaceholder: '4 到 6 位数字',
  pinChanged: 'PIN 码已修改。',
  deleteTitle: '删除这个房间',
  deleteBody: '房间里的玩家、队伍、游戏、积分、照片和头像都会永久消失，里面的所有人都会退出登录。',
  deleteRoom: '删除房间',
  confirmDelete: (name: string) => `删除${name}？`,
  cannotUndo: '此操作无法撤销。',
};
