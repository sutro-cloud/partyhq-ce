import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: 'Suas salas',
  newRoom: 'Nova sala',
  finding: 'Procurando suas salas…',
  emptyTitle: 'Ainda sem salas',
  emptyBody: 'Uma sala é uma festa: seus jogadores, equipes, jogos e placar. Crie uma e mande o nome dela para todo mundo.',
  makeFirst: 'Crie sua primeira sala',
  madeOn: (date) => `Criada em ${date}`,
  manage: 'Gerenciar',
  guestsJoin: 'Os convidados entram em {url} com a sala {room}',
  gamesPlayed: (n) => `${n} jogados`,
  openTv: 'Abrir a TV',
  hostRemote: 'Controle do anfitrião',
};
