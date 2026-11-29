import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('pt');

export const settings: Catalog['settings'] = {
  themeClear: 'Apagar tema personalizado',
  themeClearTitle: 'Apagar o tema personalizado?',
  themeClearBody: 'A imagem, as cores e a descrição dele são apagadas. Você pode descrever um novo quando quiser.',
  themeClearBodyActive:
    'A imagem, as cores e a descrição dele são apagadas, e todas as telas voltam para Ação de Graças. Você pode descrever um novo quando quiser.',
  partyTitle: 'A festa',
  songsTitle: 'Músicas',
  title: 'Ajustes',
  saveSettings: 'Salvar ajustes',

  aiOffTitle: 'Alguns recursos de IA estão desligados',
  aiOffBody: 'O administrador desta sala não adicionou as chaves de IA de que esses recursos precisam, então eles continuam desligados:',
  aiOffFeatures: {
    avatars: 'Avatares de IA, carinhas de reação e temas personalizados (chave da OpenAI)',
    translations: 'Tradução dos seus jogos para celulares em outros idiomas (chave da OpenAI)',
    voices: 'Leitura em voz alta das ações do Ação aleatória (chave da OpenAI; até lá a TV usa a própria voz)',
    videos: 'Vídeos de supercomemoração (chave do Gemini)',
  },
  aiOffHowTo:
    'Para ligá-los, abra o portal de administração, entre como o administrador que criou esta sala e adicione as chaves em Chaves de IA. Elas funcionam na hora.',
  openAdminPortal: 'Abrir o portal de administração',
  languageTitle: 'Idioma',
  roomLanguage: 'Idioma da sala',
  roomLanguageHint: 'A TV fala nele, os celulares começam nele e os jogos são escritos nele.',
  translateInto: 'Traduzir o conteúdo dos jogos para',
  translationsReady: 'Todas as traduções estão em dia.',
  translating: (left) => plural(left, { one: 'Traduzindo… falta # trecho.', other: 'Traduzindo… faltam # trechos.' }),
  translationsWaiting: (left) => plural(left, { one: '# trecho está esperando tradução.', other: '# trechos estão esperando tradução.' }),
  translationFailed: (reason) => `A tradução parou: ${reason}`,
  translationUnavailable:
    'A tradução precisa de uma chave da OpenAI no portal de administração. Até lá, os celulares em outros idiomas mostram as suas palavras.',
  translateNow: 'Traduzir agora',
  translateIntoHint:
    'Os nomes e as instruções dos jogos, e o título, o prêmio e a mensagem de boas-vindas da festa, são traduzidos por IA para estes idiomas nos celulares configurados neles. As palavras e ações dos jogos nunca são traduzidas.',

  eventTitle: 'Título do evento',
  eventTitleHint: 'O título grandão e bambo na TV.',
  prize: 'O prêmio',
  prizeHint: 'Aparece no pódio do vencedor.',
  prizePlaceholder: 'Primeira escolha das tortas',
  reactionCooldown: 'Intervalo entre reações',
  reactionCooldownHint: 'Segundos que cada celular espera entre reações na TV. 0 significa sem espera.',
  secondsUnit: 'seg',
  superCelebrations: 'Supercomemorações',
  superCelebrationsHint: 'Os jogadores podem criar um vídeo curto de IA do seu personagem comemorando e mandar para a TV, onde ele toca em tela cheia.',
  superCelebrationsOff: 'Esta sala não tem uma chave do Gemini no portal de administração, então ninguém pode criar ainda.',

  pointsTitle: 'Pontos por colocação',
  pointsBlurb:
    'Todo jogo distribui pontos do mesmo jeito: cada equipe ganha os pontos da colocação em que terminou naquele jogo. Defina aqui quanto vale cada colocação, e eles se somam no placar.',
  points: (n) => plural(n, { one: '# ponto', other: '# pontos' }),
  exampleOnePlace: 'Em todo jogo, a equipe que fica em {first} lugar ganha {firstPoints}.',
  exampleTwoPlaces: 'Em todo jogo, a equipe que fica em {first} lugar ganha {firstPoints} e a que fica em {second} lugar ganha {secondPoints}.',
  exampleTies:
    'Equipes empatadas dividem a colocação e as duas ganham os pontos dela. A próxima equipe pula uma colocação (duas equipes empatadas em 1º, depois a 3ª).',
  exampleBelow: 'Colocações abaixo da última listada ganham 0 ponto.',
  exampleRecalculates: 'Mudar isso atualiza o placar dos jogos que já aconteceram.',
  pointsForPlace: (place) => `Pontos do ${place} lugar`,
  pointsUnit: 'pts',
  removePlace: 'Remover colocação',
  addPlace: 'Adicionar colocação',

  joiningTitle: 'Entrando na festa',
  joiningBlurb: 'Para uma festa no seu próprio Wi-Fi: os convidados escaneiam a TV para se conectar e depois entram.',
  wifiName: 'Nome do Wi-Fi',
  wifiNameHint: 'Aparece no saguão da TV com um QR code que conecta. Deixe vazio para não mostrar nada.',
  wifiNamePlaceholder: 'Casa da Vovó',
  wifiPassword: 'Senha do Wi-Fi',
  wifiPasswordHint: 'Todo mundo na sala vê na TV. Deixe vazio para uma rede aberta.',
  joinMessage: 'Mensagem na TV',
  joinMessageHint: (length, max) => `Aparece embaixo do endereço do jogo, depois do Wi-Fi. ${length}/${max}`,
  joinMessagePlaceholder: 'Pegue um prato e depois escolha seu nome!',
  pickNameAtLogin: 'Escolher o nome ao entrar',
  pickNameAtLoginHint:
    'Depois do nome da sala, os convidados se escolhem numa lista com o nome de todo mundo, e só precisam da sala e do PIN. Quem souber o nome da sala vê a lista.',

  songs: {
    defaultMusic: {
      title: 'Música padrão',
      blurb: 'Toca em todo jogo que não tem música própria. Um jogo ainda pode escolher a sua música ou desligar a música.',
      remove: 'Remover a música padrão',
    },
    podiumMusic: {
      title: 'Música do pódio',
      blurb: 'Toca na TV enquanto o pódio mostra os vencedores. Sem música aqui, o pódio fica sem música.',
      remove: 'Remover a música do pódio',
    },
    lobbyMusic: {
      title: 'Música do saguão',
      blurb: 'Toca na TV no saguão e continua nos detalhes de um jogo, pausando enquanto o vídeo do jogo toca. Sem música aqui, o saguão fica em silêncio.',
      remove: 'Remover a música do saguão',
    },
    tourMusic: {
      title: 'Música do tour',
      blurb: 'Toca na TV enquanto ela mostra como usar o app. Sem música aqui, o tour fica em silêncio.',
      remove: 'Remover a música do tour',
    },
  },

  themeTitle: 'Tema',
  themeBlurb: 'Muda o fundo, as cores e o mascote em todas as telas, na hora.',
  themeThanksgiving: 'Ação de Graças',
  themeChristmas: 'Natal',
  themeCustom: 'Personalizado',
  themeDescribe: 'Descreva um tema personalizado',
  themeDescribeHint: 'A IA desenha um mascote a partir disso, e as cores vêm do mascote. O tema liga quando ficar pronto.',
  themePlaceholder: 'Uma noite assombrada de Halloween com uma abóbora vampira rabugenta',
  themeNeedsAi: 'Temas personalizados precisam de uma chave da OpenAI no portal de administração.',
  themeFailed: (reason) => `O tema não saiu: ${reason}`,
  themeDrawing: 'Desenhando seu tema… cerca de um minuto',
  themeRegenerate: 'Gerar um novo tema personalizado',
  themeGenerate: 'Gerar tema personalizado',

  photosTitle: 'Fotos da festa',
  photosBlurb: 'Fotos da festa para a TV. O servidor guarda uma cópia menor de cada uma, no tamanho da TV, e apaga o original em tamanho real.',
  photosFloat: 'Fazer flutuar atrás do pódio',
  photosFloatHint: 'O pódio da TV faz essas fotos passearem pelo fundo enquanto mostra os vencedores.',
  photosAddSome: 'Adicione algumas fotos para vê-las lá.',
  photosFull: (max) => `Esse é o máximo que uma sala comporta (${max}). Exclua algumas para adicionar mais.`,
  photosAdd: 'Adicionar fotos',
  photosUploading: (current, total) => `Enviando ${current} de ${total}…`,
  photosKeepAdding: 'Você pode continuar adicionando enquanto estas sobem.',
  photosPickMany: 'Escolha quantas quiser ou solte aqui.',
  photosSkipped: (max, skipped) =>
    plural(skipped, {
      one: `Uma sala comporta até ${max} fotos, então # foto ficou de fora.`,
      other: `Uma sala comporta até ${max} fotos, então # fotos ficaram de fora.`,
    }),
  photosCount: (count, max) => `${count} de ${max} fotos`,
  photoFailure: (file, reason) => `${file}: ${reason}`,
  photoUploadFailed: 'falha no envio',
  photoDelete: 'Excluir foto',
  photoDeleteTitle: 'Excluir esta foto?',

  resetTitle: 'Zerar o placar',
  resetBlurb: 'Limpar os resultados de um jogo remove os pontos dele e o marca como não concluído, para você poder jogar de novo.',
  resetNone: 'Nenhum jogo tem pontuação ainda.',
  resetGameLabel: (game) => `Zerar a pontuação de ${game}`,
  resetGameTitle: (game) => `Zerar ${game}?`,
  resetGameBody: 'Os resultados e os pontos dele saem do placar, e ele é marcado como não concluído.',
  reset: 'Zerar',
  resetScores: 'Zerar a pontuação',
  resetAll: 'Zerar todo o placar',
  resetAllTitle: 'Zerar todo o placar?',
  resetAllBody:
    'Os resultados e os pontos de todos os jogos são apagados, e todos os jogos são marcados como não concluídos. O placar recomeça do zero. Não dá para desfazer.',
  typeToConfirm: (word) => `Digite ${word} para confirmar`,
  resetEverything: 'Zerar tudo',
};
