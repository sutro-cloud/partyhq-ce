import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('ru');

export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · Портал администратора',
  hostHq: 'Портал администратора',
  tryAgain: 'Попробовать ещё раз',
  save: 'Сохранить',
  warmingUp: 'Разогреваем духовку…',
  language: 'Язык',
  allRooms: 'Все комнаты',
  backToRooms: 'Назад к твоим комнатам',
  roomName: 'Название комнаты',
  displayName: 'Отображаемое имя',
  username: 'Имя пользователя',
  players: (n: number) => plural(n, { one: '# игрок', few: '# игрока', many: '# игроков', other: '# игрока' }),
  teams: (n: number) => plural(n, { one: '# команда', few: '# команды', many: '# команд', other: '# команды' }),
  games: (n: number) => plural(n, { one: '# игра', few: '# игры', many: '# игр', other: '# игры' }),
};
