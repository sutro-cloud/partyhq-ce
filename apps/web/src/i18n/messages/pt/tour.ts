import type { Catalog } from '../en/index.ts';

export const tour: Catalog['tour'] = {
  heading: 'Jogue pelo celular',
  phoneFrameTitle: 'O app no celular de um convidado',
  steps: {
    join: {
      title: 'Entre na festa',
      caption: (info) =>
        `${info.address ? `Abra ${info.address} no celular` : 'Abra o jogo no celular'}, digite o nome da sala${info.room ? ` (${info.room})` : ''} e depois ${info.pickName ? 'escolha seu nome' : 'seu usuário'} e seu PIN.`,
    },
    react: {
      title: 'Reaja na TV',
      caption: 'Toque numa carinha no Início e seu personagem aparece aqui na TV. Digite algumas palavras antes, e seu personagem grita.',
    },
    games: {
      title: 'Veja os jogos',
      caption: 'A aba Jogos tem todos os jogos: quem joga, como jogar e o vídeo que explica.',
    },
    scores: {
      title: 'Acompanhe o placar',
      caption: 'O Placar mostra os pontos de cada equipe e quem está ganhando, atualizado depois de cada jogo.',
    },
    celebrate: {
      title: 'Faça uma supercomemoração',
      caption: 'Descreva uma cena, escolha um ou dois personagens e a IA faz um vídeo curto com eles. Quando ficar pronto, mande para a TV.',
    },
  },
  shout: {
    forTeam: (team) => `Vai, ${team}!`,
    noTeam: 'A melhor festa de todas!',
  },
  examples: {
    solo: { label: 'Um personagem', prompt: 'Mariana dançando em cima de uma torta de abóbora' },
    duo: { label: 'Dois personagens', prompt: 'Davi provocando o João por ter vencido o jogo da garrafa' },
  },
  exampleVideoLabel: (prompt) => `Um exemplo de supercomemoração: ${prompt}`,
  phone: {
    lookAtTv: 'Olhe para a TV',
    lookAtTvHint: 'Ela está mostrando como usar este app, um toque por vez.',
  },
};
