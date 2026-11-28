import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: 'Главная',
    games: 'Игры',
    scores: 'Счёт',
    host: 'Ведущий',
    logOut: 'Выйти',
  },
  mainNav: 'Главное меню',
  logOutConfirm: {
    title: 'Выйти?',
    body: 'Чтобы вернуться, понадобятся твоё имя пользователя и PIN.',
    confirm: 'Выйти',
  },
  hostNav: {
    label: 'Ведущий',
    remote: 'Пульт',
    players: 'Игроки',
    teams: 'Команды',
    games: 'Игры',
    settings: 'Опции',
  },
  tv: {
    start: 'Нажми, чтобы начать шоу',
    startHint: 'Одно касание включает звук и разворачивает экран',
    logOut: 'Выйти',
  },
};
