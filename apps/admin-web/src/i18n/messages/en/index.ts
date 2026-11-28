import { common } from './common.ts';
import { hostProfile } from './hostProfile.ts';
import { newRoom } from './newRoom.ts';
import { room } from './room.ts';
import { rooms } from './rooms.ts';
import { shell } from './shell.ts';
import { signIn } from './signIn.ts';

/**
 * The admin site's words in English, the source language. Every other language implements `Catalog`, so a key added
 * here fails the typecheck until each language has it. One namespace per page; see docs/i18n.md.
 */
export const en = {
  common,
  shell,
  signIn,
  rooms,
  room,
  newRoom,
  hostProfile,
};

export type Catalog = typeof en;
