import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: '这个 Google 账号不在本站的嘉宾名单上。请联系站点管理员添加你的邮箱。',
    cancelled: '登录已取消。再试一次吧。',
    failed: 'Google 登录没有完成，请再试一次。',
    unconfigured: '这台服务器还没有设置 Google 登录。',
  },
  nothingSetUp: '这台服务器还没有设置任何登录方式。请参阅 docs/google-oauth.md。',
  heading: '办你自己的派对',
  intro: '创建房间，让大家用手机加入，再在电视上主持整场派对。',
  signIn: '登录',
  createAccount: '创建账号',
  email: '邮箱',
  password: '密码',
  passwordHint: '至少 8 个字符。',
  or: '或',
  withGoogle: '使用 Google 登录',
};
