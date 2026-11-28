import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('pt');

export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · Portal de administração',
  hostHq: 'Portal de administração',
  tryAgain: 'Tentar de novo',
  save: 'Salvar',
  warmingUp: 'Esquentando o forno…',
  language: 'Idioma',
  allRooms: 'Todas as salas',
  backToRooms: 'Voltar às suas salas',
  roomName: 'Nome da sala',
  displayName: 'Nome de exibição',
  username: 'Usuário',
  players: (n) => plural(n, { one: '# jogador', other: '# jogadores' }),
  teams: (n) => plural(n, { one: '# equipe', other: '# equipes' }),
  games: (n) => plural(n, { one: '# jogo', other: '# jogos' }),
};
