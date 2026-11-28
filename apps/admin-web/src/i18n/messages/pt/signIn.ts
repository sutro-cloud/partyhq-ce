import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'Essa conta do Google não está na lista de convidados deste site. Peça a quem cuida dele para adicionar o seu e-mail.',
    cancelled: 'A entrada foi cancelada. Tente mais uma vez.',
    failed: 'A entrada com o Google não terminou. Tente de novo.',
    unconfigured: 'A entrada com o Google ainda não está configurada neste servidor.',
  },
  nothingSetUp: 'Nenhum jeito de entrar está configurado neste servidor ainda. Veja docs/google-oauth.md.',
  heading: 'Comande a sua própria festa',
  intro: 'Crie uma sala, ponha todo mundo no celular e comande o show pela TV.',
  signIn: 'Entrar',
  createAccount: 'Criar conta',
  email: 'E-mail',
  password: 'Senha',
  passwordHint: 'Pelo menos 8 caracteres.',
  or: 'ou',
  withGoogle: 'Entrar com o Google',
};
