import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: 'Новая комната',
  nameHint: 'Гости вводят его, чтобы войти. Буквы, цифры, точки и дефисы.',
  checking: 'Проверяем…',
  nameFree: (name: string) => `Название «${name}» свободно`,
  suggestName: 'Предложить название',
  youTitle: 'Ты в комнате',
  youBody: 'Ты ведущий. Входи с телефона или ТВ по названию комнаты, своему имени пользователя и PIN этой комнаты.',
  usernameHint: 'Одно и то же во всех комнатах',
  pin: 'PIN',
  pinHint: 'От 4 до 6 цифр',
  makingRoom: 'Накрываем на стол…',
  makeRoom: 'Создать комнату',
};
