import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'Добро пожаловать на вечеринку!',
  intro: 'У этого приложения пока нет администратора. Настрой его: ты будешь создавать комнаты, вести вечеринки и хранить ключи ИИ.',
  step: (n, of) => `Шаг ${n} из ${of}`,
  youTitle: 'Кто ты?',
  youBody:
    'Ты ведущий в каждой комнате, которую создаёшь, так что играешь тоже. Гости видят твоё отображаемое имя на ТВ. Ты входишь сюда и в игру на телефоне или ТВ со своим именем пользователя.',
  usernameHint: 'Только твоё, и потом его не сменить.',
  confirmPassword: 'Пароль ещё раз',
  passwordsDiffer: 'Пароли не совпадают.',
  next: 'Далее',
  back: 'Назад',
  keysTitle: 'Ключи ИИ',
  keysBody: 'Они включают ИИ-функции. Оба необязательны, и ты можешь добавить или сменить их в любой момент в разделе «Ключи ИИ».',
  finishing: 'Накрываем на стол…',
  finish: 'Завершить настройку',
  skipKeys: 'Завершить без ключей',
};
