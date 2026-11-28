import type { Catalog } from '../en/index.ts';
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

/** The app's words in Spanish (neutral Latin American). */
export const es: Catalog = {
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
