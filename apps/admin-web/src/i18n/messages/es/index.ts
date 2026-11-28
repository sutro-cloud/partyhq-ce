import type { Catalog } from '../en/index.ts';
import { common } from './common.ts';
import { hostProfile } from './hostProfile.ts';
import { newRoom } from './newRoom.ts';
import { room } from './room.ts';
import { rooms } from './rooms.ts';
import { shell } from './shell.ts';
import { signIn } from './signIn.ts';

/** The admin site's words in Spanish (neutral Latin American). */
export const es: Catalog = {
  common,
  shell,
  signIn,
  rooms,
  room,
  newRoom,
  hostProfile,
};
