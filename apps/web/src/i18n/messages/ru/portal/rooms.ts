import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: 'Твои комнаты',
  newRoom: 'Новая комната',
  finding: 'Ищем твои комнаты…',
  emptyTitle: 'Комнат пока нет',
  emptyBody: 'Комната это одна вечеринка: её игроки, команды, игры и счёт. Создай комнату и сообщи всем её название.',
  makeFirst: 'Создай первую комнату',
  madeOn: (date: string) => `Создана ${date}`,
  manage: 'Управление',
  guestsJoin: 'Гости заходят на {url}, комната {room}',
  gamesPlayed: (n: number) => `сыграно: ${n}`,
  openTv: 'Открыть ТВ',
  hostRemote: 'Пульт ведущего',
};
