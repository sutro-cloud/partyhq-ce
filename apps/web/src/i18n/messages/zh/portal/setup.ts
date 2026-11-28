import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: '欢迎来到派对！',
  intro: '还没有人管理这个应用。先设置它的管理员：你将创建房间、主持派对，并保管 AI 密钥。',
  step: (n, of) => `第 ${n} 步，共 ${of} 步`,
  youTitle: '你是谁？',
  youBody: '你是自己创建的每个房间的主持人，所以你也会参与游戏。宾客会在电视上看到你的显示名称。你用用户名在这里登录，也用它在手机或电视上进入游戏。',
  usernameHint: '仅属于你，之后不能更改。',
  confirmPassword: '再输入一次密码',
  passwordsDiffer: '两次输入的密码不一致。',
  next: '下一步',
  back: '上一步',
  keysTitle: 'AI 密钥',
  keysBody: '它们用来开启 AI 功能。两个都是可选的，你可以随时在“AI 密钥”里添加或更改。',
  finishing: '正在摆桌子…',
  finish: '完成设置',
  skipKeys: '不添加密钥，直接完成',
};
