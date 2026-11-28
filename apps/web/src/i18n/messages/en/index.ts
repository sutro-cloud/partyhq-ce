import { adminGames } from './adminGames.ts';
import { avatar } from './avatar.ts';
import { celebrate } from './celebrate.ts';
import { common } from './common.ts';
import { editor } from './editor.ts';
import { gameTypes, playModes, rankings } from './gameTypes.ts';
import { games } from './games.ts';
import { home } from './home.ts';
import { leaderboard } from './leaderboard.ts';
import { login } from './login.ts';
import { pin } from './pin.ts';
import { portal } from './portal/index.ts';
import { players } from './players.ts';
import { reactionBar } from './reactionBar.ts';
import { reactions } from './reactions.ts';
import { remote } from './remote.ts';
import { scenes } from './scenes.ts';
import { settings } from './settings.ts';
import { shell } from './shell.ts';
import { stage } from './stage.ts';
import { teams } from './teams.ts';
import { tour } from './tour.ts';
import { ui } from './ui.ts';

/**
 * The app's words in English, the source language. Every other language implements `Catalog`, so a key added here
 * fails the typecheck until each language has it. One namespace per area of the app; see docs/i18n.md.
 */
export const en = {
  common,
  gameTypes,
  playModes,
  rankings,
  scenes,
  reactions,
  shell,
  login,
  home,
  games,
  leaderboard,
  celebrate,
  avatar,
  pin,
  reactionBar,
  ui,
  stage,
  tour,
  remote,
  editor,
  adminGames,
  players,
  teams,
  settings,
  portal,
};

export type Catalog = typeof en;
