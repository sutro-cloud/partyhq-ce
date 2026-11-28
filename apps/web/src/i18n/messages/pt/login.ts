import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: 'Qual sala?',
  room: 'Sala',
  roomHint: 'Peça o nome da sala ao anfitrião.',
  changeRoom: 'Trocar de sala',
  findingRoom: 'Procurando a sala…',
  whoIsPlaying: 'Quem vai jogar?',
  pickYourName: 'Escolha seu nome',
  username: 'Usuário',
  pin: 'PIN',
  askHostPin: 'Peça o seu ao anfitrião',
  askHostUsernameAndPin: 'Peça seu usuário e seu PIN ao anfitrião',
  checking: 'Conferindo…',
  letsPlay: 'Bora jogar!',
  sameName: (name, username) => `${name} (${username})`,
  adminPortal: 'Vai fazer uma festa? Abra o portal de administração',
  launch: {
    opening: 'Abrindo sua sala…',
    missingPass: 'Esse link está sem o passe. Abra a sala de novo pelo portal de administração.',
    useLoginInstead: 'Entrar com um PIN',
  },
};
