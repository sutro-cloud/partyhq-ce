import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { aiKeys } from './aiKeys.ts';
import { common } from './common.ts';
import { newRoom } from './newRoom.ts';
import { room } from './room.ts';
import { rooms } from './rooms.ts';
import { setup } from './setup.ts';
import { shell } from './shell.ts';
import { signIn } from './signIn.ts';

/** The admin portal's words in Spanish (neutral Latin American). */
export const portal: Catalog = {
  common,
  shell,
  signIn,
  rooms,
  room,
  newRoom,
  setup,
  aiKeys,
};
