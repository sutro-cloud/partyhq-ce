import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The sign-in page. */
export const signIn: Catalog['signIn'] = {
  heading: '办你自己的派对',
  intro: '创建房间，让大家用手机加入，再在电视上主持整场派对。',
  signIn: '登录',
  createAccount: '创建账号',
  password: '密码',
  passwordHint: '至少 8 个字符。',
  forgot: '忘记了？运行服务器的人可以用这条命令设置新密码：just set-password <用户名>',
};
