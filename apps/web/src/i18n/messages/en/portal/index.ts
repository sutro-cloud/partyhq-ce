import { common } from './common.ts';
import { aiKeys } from './aiKeys.ts';
import { newRoom } from './newRoom.ts';
import { room } from './room.ts';
import { rooms } from './rooms.ts';
import { setup } from './setup.ts';
import { shell } from './shell.ts';
import { signIn } from './signIn.ts';

/**
 * The admin portal's words in English, the source language. Every other language implements `Catalog`, so a key added
 * here fails the typecheck until each language has it. One namespace per page; see docs/i18n.md.
 */
export const portal = {
  common,
  shell,
  signIn,
  rooms,
  room,
  newRoom,
  setup,
  aiKeys,
};

export type PortalCatalog = typeof portal;
