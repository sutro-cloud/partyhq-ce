import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: 'Какая комната?',
  room: 'Комната',
  roomHint: 'Спроси у ведущего название комнаты.',
  changeRoom: 'Сменить комнату',
  findingRoom: 'Ищем комнату…',
  whoIsPlaying: 'Кто играет?',
  pickYourName: 'Выбери своё имя',
  username: 'Имя пользователя',
  pin: 'PIN',
  askHostPin: 'Спроси его у ведущего',
  askHostUsernameAndPin: 'Спроси у ведущего своё имя пользователя и PIN',
  checking: 'Проверяем…',
  letsPlay: 'Играем!',
  sameName: (name: string, username: string) => `${name} (${username})`,
  adminPortal: 'Устраиваешь вечеринку? Открой портал администратора',
  launch: {
    opening: 'Открываем твою комнату…',
    missingPass: 'В этой ссылке нет пропуска. Открой комнату ещё раз с портала администратора.',
    useLoginInstead: 'Войти по PIN',
  },
};
