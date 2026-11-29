import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: 'Начать вечеринку',
  openWithHost:
    'Каждая кнопка открывает новую вкладку, где ты вошёл как {host}. На другом устройстве открой {url} и войди: комната {room}, имя пользователя {username} и твой PIN.',
  openWithoutHost: 'Каждая кнопка открывает новую вкладку, где ты вошёл как ведущий. На другом устройстве открой {url} и войди: комната {room} и твой PIN.',
  guestsOpen: 'Гости открывают {url} и вводят комнату {room}.',
  copyInvite: 'Скопировать приглашение',
  copied: 'Скопировано!',
  invite: (url: string, room: string) => `Заходи на вечеринку: ${url}, комната ${room}`,
  renameHint: 'Гости вводят его, чтобы войти. Переименование никого не разлогинит, но сообщи всем новое название.',
  newPin: 'Новый PIN ведущего',
  newPinHint: 'После смены ведущий выйдет на всех телефонах и ТВ.',
  pinPlaceholder: 'От 4 до 6 цифр',
  pinChanged: 'PIN изменён.',
  deleteTitle: 'Удалить эту комнату',
  deleteBody: 'Её игроки, команды, игры, счёт, фото и аватары исчезнут навсегда, а все, кто в ней, выйдут.',
  deleteRoom: 'Удалить комнату',
  confirmDelete: (name: string) => `Удалить «${name}»?`,
  cannotUndo: 'Это нельзя отменить.',
};
