import type { SceneKey } from '@playgiving/shared';
import { balance } from './balance.ts';
import { blow } from './blow.ts';
import { build } from './build.ts';
import { dance } from './dance.ts';
import { flip } from './flip.ts';
import { hop } from './hop.ts';
import { race } from './race.ts';
import { relay } from './relay.ts';
import { spotlight } from './spotlight.ts';
import { think } from './think.ts';
import { toss } from './toss.ts';
import type { SceneFactory } from './types.ts';

export const scenes = { race, hop, toss, think, relay, balance, blow, dance, flip, build, spotlight } satisfies Record<SceneKey, SceneFactory>;
