import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('pt');

export const common: Catalog['common'] = {
  host: 'Anfitrião',
  jumpTo: 'Ir para',
  appName: 'PlayGiving',
  save: 'Salvar',
  saving: 'Salvando…',
  cancel: 'Cancelar',
  close: 'Fechar',
  delete: 'Excluir',
  done: 'Pronto',
  edit: 'Editar',
  back: 'Voltar',
  next: 'Próximo',
  tryAgain: 'Tentar de novo',
  loading: 'Carregando…',
  tuningIn: 'Sintonizando…',
  yes: 'Sim',
  no: 'Não',
  on: 'Ligado',
  off: 'Desligado',
  backToLobby: 'Voltar ao saguão',
  ordinal: (n) => `${n}º`,
  points: (n) => plural(n, { one: '# pt', other: '# pts' }),
  duration: (seconds) => {
    if (seconds < 60) return `${seconds} s`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
  },
  players: (n) => plural(n, { one: '# jogador', other: '# jogadores' }),
  teams: (n) => plural(n, { one: '# equipe', other: '# equipes' }),
  games: (n) => plural(n, { one: '# jogo', other: '# jogos' }),
  language: {
    label: 'Idioma',
    followRoom: (name) => `Idioma da sala (${name})`,
  },
  errors: {
    unreachable: 'Não consegui falar com o servidor da festa. Confira o Wi-Fi.',
    generic: 'Algo deu errado.',
    status: (status) => `Algo deu errado (${status}).`,
    contractDrift: 'O servidor mandou uma resposta inesperada. Recarregue a página.',
  },
};
