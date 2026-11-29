import type { Catalog } from '../en/index.ts';

export const gameTypes: Catalog['gameTypes'] = {
  countdown: {
    label: 'Contagem regressiva',
    timeLabel: 'Duração da contagem',
    summary: 'O cronômetro conta para trás e o jogo acaba no zero. Toque em cada equipe quando ela terminar.',
  },
  stopwatch: {
    label: 'Cronômetro',
    timeLabel: 'Limite de tempo',
    summary: 'O cronômetro conta a partir do zero e o jogo acaba no limite de tempo. Toque em cada equipe quando ela terminar.',
  },
  guess: {
    label: 'Adivinhe a palavra',
    timeLabel: 'Tempo por equipe',
    summary:
      'As equipes jogam uma de cada vez. Sorteie uma palavra para cada equipe; ela aparece na TV e o cronômetro corre até acertarem ou o tempo acabar. Vence quem adivinhar mais rápido.',
  },
  roundrobin: {
    label: 'Todos contra todos',
    timeLabel: 'Tempo por partida',
    summary:
      'Cada equipe joga contra todas as outras, duas por vez. Toque no vencedor de cada partida; quem tiver mais vitórias fica em 1º e as vitórias mais rápidas desempatam.',
  },
  hotpotato: {
    label: 'Batata quente',
    timeLabel: 'A música toca por até',
    summary:
      'Todo mundo joga. A música para num momento aleatório, até esse limite; toque em quem saiu e depois retome. Uma equipe sai quando todos os seus jogadores saem, e a última equipe de pé fica em 1º.',
  },
  randomaction: {
    label: 'Ação aleatória',
    timeLabel: 'Tempo',
    summary:
      'Todo mundo joga. Toque em Mostrar ação para pôr na TV uma ação aleatória da sua lista; a mesma pode sair de novo. Toque em quem saiu; uma equipe sai quando todos os seus jogadores saem, e a última equipe de pé fica em 1º.',
  },
};

export const playModes: Catalog['playModes'] = {
  together: { label: 'Todos juntos', summary: 'Todas as equipes jogam ao mesmo tempo, com um único relógio.' },
  turns: { label: 'Uma de cada vez', summary: 'As equipes jogam em turnos, cada uma com o seu relógio. Comece cada turno pelo controle remoto.' },
};

export const rankings: Catalog['rankings'] = {
  'first-wins': { label: 'Quem termina primeiro vence', summary: 'A primeira equipe a terminar fica em 1º, a próxima em 2º, e assim por diante.' },
  'first-loses': {
    label: 'Quem termina primeiro perde',
    summary: 'A primeira equipe a terminar (ou desistir) fica em último; as equipes que ainda estiverem no jogo no fim dividem o 1º lugar.',
  },
};
