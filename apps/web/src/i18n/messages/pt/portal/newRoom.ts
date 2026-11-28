import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: 'Nova sala',
  nameHint: 'Os convidados digitam isto para entrar. Letras, números, pontos e hifens.',
  checking: 'Conferindo…',
  nameFree: (name) => `${name} está livre`,
  suggestName: 'Sugerir um nome',
  youTitle: 'Você, na sala',
  youBody: 'Você é o anfitrião. Entre pelo celular ou pela TV com o nome da sala, seu usuário e o PIN desta sala.',
  usernameHint: 'O seu em todas as salas',
  pin: 'PIN',
  pinHint: 'De 4 a 6 dígitos',
  makingRoom: 'Pondo a mesa…',
  makeRoom: 'Criar a sala',
};
