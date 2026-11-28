import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'Этого аккаунта Google нет в списке гостей сайта. Попроси того, кто им управляет, добавить твою почту.',
    cancelled: 'Вход отменён. Попробуй ещё раз.',
    failed: 'Вход через Google не завершился. Попробуй ещё раз.',
    unconfigured: 'Вход через Google на этом сервере ещё не настроен.',
  },
  nothingSetUp: 'На этом сервере пока не настроен ни один способ входа. См. docs/google-oauth.md.',
  heading: 'Устрой свою вечеринку',
  intro: 'Создай комнату, собери всех с телефонами и веди шоу с ТВ.',
  signIn: 'Войти',
  createAccount: 'Создать аккаунт',
  email: 'Эл. почта',
  password: 'Пароль',
  passwordHint: 'Не короче 8 символов.',
  or: 'или',
  withGoogle: 'Войти через Google',
};
