import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('pt');

export const common: Catalog['common'] = {
  pageTitle: 'The Hunger Games · Central do Anfitrião',
  hostHq: 'Central do Anfitrião',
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
