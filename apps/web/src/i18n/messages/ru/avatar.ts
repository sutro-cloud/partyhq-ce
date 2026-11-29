import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('ru');

export const avatar: Catalog['avatar'] = {
  photo: 'Фото',
  avatar: 'Аватар',
  drawing: 'Рисуем…',
  retakePhoto: 'Переснять или заменить фото',
  takePhoto: 'Сделать или загрузить фото',
  photoHint: 'Лучше всего подойдёт чёткое, хорошо освещённое лицо.',
  fixLabel: 'Что-то поправить? (необязательно)',
  fixHint: 'ИИ узнает об этом только для этого рисунка.',
  fixPlaceholder: 'У неё зелёные глаза',
  drawingAvatar: 'Рисуем аватар…',
  redraw: 'Нарисовать аватар заново с ИИ',
  generate: 'Создать аватар с ИИ',
  aiOffHost: 'ИИ-аватары выключены: у этой комнаты нет ключа OpenAI на портале администратора. Готовый аватар можно загрузить ниже.',
  aiOffPlayer: 'ИИ-художник сегодня не работает. Но ниже можно загрузить картинку для своего персонажа.',
  needPhotoHost: 'Сначала загрузи фото, и ИИ превратит его в мультяшку.',
  needPhotoPlayer: 'Сначала сделай селфи, и ИИ превратит тебя в мультяшку.',
  failed: (reason: string) => `Аватар не получился: ${reason}`,
  useStyleForEveryone: 'Взять этот стиль для всех',
  everyoneCopiesStyle: 'Теперь все копируют этот стиль',
  uploadFinished: 'Загрузить готовый аватар',
  uploadFinishedHint: 'Пропусти ИИ и возьми свою картинку.',
  reactionFaces: 'Лица для реакций',
  facesCount: (done: number, total: number) => `${done} из ${total}`,
  drawMissing: (count: number) =>
    plural(count, {
      one: 'Дорисовать # недостающее лицо',
      few: 'Дорисовать # недостающих лица',
      many: 'Дорисовать # недостающих лиц',
      other: 'Дорисовать # недостающих лица',
    }),
  drawingFaces: 'Рисуем… лица появляются по мере готовности',
};
