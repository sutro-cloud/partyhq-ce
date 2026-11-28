import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: 'В эфире',
  offline: 'Нет связи',
  reconnecting: 'Переподключаемся',
  editCharacter: 'Изменить персонажа',
  characterTitle: 'Твой персонаж',
  makeCharacter: 'Создай своего персонажа',
  noTeamYet: 'Пока без команды',
  knockedOut: (game: string) => `Для тебя игра «${game}» закончилась`,
  playingNow: (game: string) => `Твой выход в игре «${game}»!`,
  sittingOut: (game: string) => `Ты пропускаешь игру «${game}»`,
  standing: (place: string, points: string) => `${place} место · ${points}`,
  standings: 'Положение команд',
  noTeamsTitle: 'Команд пока нет',
  noTeamsBody: 'Ведущий ещё выбирает команды.',
  happeningNow: 'Происходит сейчас',
  myTeam: 'Моя команда',
  mySettings: 'Мои настройки',
  you: 'Ты',
};
