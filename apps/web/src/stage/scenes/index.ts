import type { SceneKey } from '@playgiving/shared';
import { hop } from './hop.ts';
import { race } from './race.ts';
import { think } from './think.ts';
import { toss } from './toss.ts';
import type { SceneFactory } from './types.ts';

export const scenes = { race, hop, toss, think } satisfies Record<SceneKey, SceneFactory>;
