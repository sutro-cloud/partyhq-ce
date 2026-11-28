import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('ru');

export const common: Catalog['common'] = {
  host: 'Ведущий',
  jumpTo: 'Перейти к',
  appName: 'PlayGiving',
  save: 'Сохранить',
  saving: 'Сохраняем…',
  cancel: 'Отмена',
  close: 'Закрыть',
  delete: 'Удалить',
  done: 'Готово',
  edit: 'Изменить',
  back: 'Назад',
  next: 'Дальше',
  tryAgain: 'Попробовать ещё раз',
  loading: 'Загружаем…',
  tuningIn: 'Настраиваемся…',
  yes: 'Да',
  no: 'Нет',
  on: 'Вкл.',
  off: 'Выкл.',
  backToLobby: 'В лобби',
  ordinal: (n: number) => `${n}-е`,
  points: (n: number) => plural(n, { one: '# очко', few: '# очка', many: '# очков', other: '# очка' }),
  duration: (seconds: number) => {
    if (seconds < 60) return `${seconds} с`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} мин ${rest} с` : `${minutes} мин`;
  },
  players: (n: number) => plural(n, { one: '# игрок', few: '# игрока', many: '# игроков', other: '# игрока' }),
  teams: (n: number) => plural(n, { one: '# команда', few: '# команды', many: '# команд', other: '# команды' }),
  games: (n: number) => plural(n, { one: '# игра', few: '# игры', many: '# игр', other: '# игры' }),
  language: {
    label: 'Язык',
    followRoom: (name: string) => `Язык комнаты (${name})`,
  },
  errors: {
    unreachable: 'Не удаётся связаться с сервером вечеринки. Проверь Wi-Fi.',
    generic: 'Что-то пошло не так.',
    status: (status: number) => `Что-то пошло не так (${status}).`,
    contractDrift: 'Сервер прислал неожиданный ответ. Перезагрузи страницу.',
  },
};
