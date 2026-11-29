import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'Bem-vindo à festa!',
  intro: 'Ninguém administra este app ainda. Configure o administrador: você vai criar salas, ser o anfitrião das festas e guardar as chaves de IA.',
  step: (n, of) => `Passo ${n} de ${of}`,
  youTitle: 'Quem é você?',
  youBody:
    'Você é o anfitrião em todas as salas que criar, então também joga. Os convidados veem o seu nome de exibição na TV. Você entra aqui, e no jogo pelo celular ou pela TV, com o seu nome de usuário.',
  usernameHint: 'Só seu, e não pode ser mudado depois.',
  confirmPassword: 'Senha de novo',
  passwordsDiffer: 'As duas senhas não são iguais.',
  next: 'Avançar',
  back: 'Voltar',
  keysTitle: 'Chaves de IA',
  keysBody: 'Elas ligam os recursos de IA. As duas são opcionais, e você pode adicionar ou trocar quando quiser em Chaves de IA.',
  finishing: 'Pondo a mesa…',
  finish: 'Concluir a configuração',
  skipKeys: 'Concluir sem chaves',
};
