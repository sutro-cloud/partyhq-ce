import { Rectangle, Texture } from 'pixi.js';
import type { CastTeam } from '../cast.ts';
import { bakeHead, type BakedHead } from '../heads.ts';
import type { Bobblehead } from './bobblehead.ts';
import type { HeadLook, SceneTeam } from './types.ts';

/** One texture per head, with a frame rectangle per GIF frame; `destroy` frees it once, frames and all. */
export function toHeadLook(head: BakedHead): HeadLook & { destroy(): void } {
  const strip = Texture.from(head.strip as HTMLCanvasElement | HTMLImageElement);
  const frames = head.frameMs.map((time, i) => ({
    texture: new Texture({ source: strip.source, frame: new Rectangle(i * head.size, 0, head.size, head.size) }),
    time: time || 100,
  }));
  return {
    frames,
    cutout: head.cutout,
    destroy: () => {
      frames.forEach((frame) => frame.texture.destroy(false));
      strip.destroy(true);
    },
  };
}

export type Cast = { teams: SceneTeam[]; destroy(): void };

export async function buildCast(teams: CastTeam[]): Promise<Cast> {
  await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 24px "Fredoka Variable"')]).catch(() => {});
  const heads: { destroy(): void }[] = [];
  const built = await Promise.all(
    teams.map(async (team) => ({
      id: team.id,
      name: team.name,
      emoji: team.emoji,
      color: team.color,
      characters: await Promise.all(
        team.members.map(async (member) => {
          const head = toHeadLook(await bakeHead(member.imageUrl, member.name, team.color));
          heads.push(head);
          return { id: member.id, name: member.name, head, puppets: new Set<Bobblehead>() };
        }),
      ),
    })),
  );
  return { teams: built, destroy: () => heads.forEach((head) => head.destroy()) };
}
