import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: '新房间',
  nameHint: '客人输入它来加入。可用字母、数字、点和短横线。',
  checking: '检查中…',
  nameFree: (name: string) => `${name}可以用`,
  suggestName: '推荐一个名字',
  youTitle: '你在房间里的身份',
  youBody: '你是主持人。用房间名、你的用户名和这个房间的 PIN 码，在手机或电视上登录。',
  usernameHint: '在每个房间都一样',
  pin: 'PIN 码',
  pinHint: '4 到 6 位数字',
  makingRoom: '正在摆桌子…',
  makeRoom: '创建房间',
};
