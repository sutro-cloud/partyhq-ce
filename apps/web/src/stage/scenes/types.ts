import type { LiveClock } from '@playgiving/shared';
import type { Application, Container, FrameObject } from 'pixi.js';
import type { Bobblehead } from './bobblehead.ts';

/** A head's frames (one for a still face) and whether it is a cut-out head that tucks into the body. */
export type HeadLook = { frames: FrameObject[]; cutout: boolean };

export type SceneCharacter = {
  id: string;
  name: string;
  head: HeadLook;
  /** Every rig a scene builds for this character registers here, so reactions can find it without the scene's help. */
  puppets: Set<Bobblehead>;
};

export type SceneTeam = { id: string; name: string; emoji: string; color: string; characters: SceneCharacter[] };

export type SceneContext = {
  app: Application;
  stage: Container;
  teams: SceneTeam[];
  /** countdown → idle, running → the action driven by `progress`, paused → freeze, timeup → celebrate. */
  getClock: () => LiveClock;
};

export type SceneFrame = { width: number; height: number; dt: number };

export type Scene = { update(frame: SceneFrame): void; destroy(): void };

export type SceneFactory = (ctx: SceneContext) => Scene;
