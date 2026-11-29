import { Container, Graphics } from 'pixi.js';
import { INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, frac, idlePose, jumpPose, packTeams, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const MAT = '#ff9a3d';
const MAT_STRIPE = '#ffc93c';
const PILLAR = '#d81e5b';
const WALL = '#7b4bd6';

export const hop: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(21);
  const root = new Container();
  const house = new Graphics();
  const pads = new Graphics();
  const crowd = new Container();
  root.addChild(house, pads, crowd);
  stage.addChild(root);

  const jumpers = teams.map((team) =>
    team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      crowd.addChild(figure.view);
      return { figure, phase: random(), period: 0.78 + random() * 0.36, reach: 0.75 + random() * 0.4 };
    }),
  );

  let t = 0;
  let size = '';

  function layout(w: number, h: number): void {
    const pillarW = Math.max(18, w * 0.045);
    const top = h * 0.2;
    const area = { x: pillarW * 1.6, y: top, w: w - pillarW * 3.2, h: h * 0.985 - top };
    const packing = packTeams(
      teams.map((team) => team.characters.length),
      area,
      { topRoom: BODY_HEIGHT + 1.05, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.22, maxHeadPx: Math.min(150, h * 0.17) },
    );
    const head = packing.headPx;
    const backFeet = Math.min(...packing.zones.flatMap((zone) => zone.slots.map((slot) => slot.y)), h * 0.8);
    const matTop = backFeet - head * 0.34;

    house.clear();
    house
      .roundRect(pillarW * 0.5, top * 0.75, w - pillarW, h, pillarW)
      .fill({ color: WALL, alpha: 0.5 })
      .stroke({ color: INK, width: 4 });
    for (let x = pillarW * 2.4; x < w - pillarW * 2; x += Math.max(36, w * 0.05)) {
      house.rect(x, top * 0.75, 3, matTop - top * 0.75).fill({ color: lighten(WALL, 0.5), alpha: 0.45 });
    }
    for (const x of [pillarW * 0.35, w - pillarW * 1.85]) {
      house
        .roundRect(x, top * 0.55, pillarW * 1.5, h, pillarW * 0.75)
        .fill(PILLAR)
        .stroke({ color: INK, width: 4 });
      for (let y = top * 0.55 + pillarW; y < h; y += pillarW * 1.6) {
        house.roundRect(x + 2, y, pillarW * 1.5 - 4, pillarW * 0.5, pillarW * 0.25).fill({ color: MAT_STRIPE, alpha: 0.9 });
      }
      house
        .circle(x + pillarW * 0.75, top * 0.55, pillarW * 0.95)
        .fill(MAT_STRIPE)
        .stroke({ color: INK, width: 4 });
    }
    house
      .roundRect(-10, matTop, w + 20, h, Math.min(40, h * 0.08))
      .fill(MAT)
      .stroke({ color: INK, width: 5 });
    const bump = Math.max(46, w / 14);
    for (let x = bump * 0.5; x < w; x += bump) {
      house.roundRect(x - bump * 0.42, matTop + 9, bump * 0.84, h, bump * 0.3).fill({ color: MAT_STRIPE, alpha: 0.55 });
    }

    pads.clear();
    packing.zones.forEach((zone, i) => {
      const team = teams[i]!;
      const slots = zone.slots;
      if (slots.length === 0) return;
      const xs = slots.map((slot) => slot.x);
      const ys = slots.map((slot) => slot.y);
      const x0 = Math.min(...xs) - head * 0.78;
      const y0 = Math.min(...ys) - head * 0.3;
      const padW = Math.max(...xs) - Math.min(...xs) + head * 1.56;
      const padH = Math.max(...ys) - Math.min(...ys) + head * 0.6;
      pads
        .roundRect(x0, y0 + head * 0.08, padW, padH, head * 0.3)
        .fill(darken(team.color, 0.25))
        .stroke({ color: INK, width: 4 });
      pads
        .roundRect(x0, y0, padW, padH, head * 0.3)
        .fill(lighten(team.color, 0.25))
        .stroke({ color: INK, width: 4 });
      slots.forEach((slot, k) => {
        const jumper = jumpers[i]![k]!;
        jumper.figure.view.position.set(slot.x, slot.y);
        jumper.figure.setHeadSize(head);
      });
    });
  }

  return {
    update({ width, height, dt }) {
      const key = `${width}x${height}`;
      if (key !== size) {
        size = key;
        layout(width, height);
      }
      const clock = getClock();
      if (clock.stage !== 'paused') t += dt;
      const energy = 0.7 + 0.3 * progressOf(clock);
      for (const team of jumpers) {
        for (const { figure, phase, period, reach } of team) {
          if (clock.stage === 'countdown') figure.pose(idlePose(t, phase));
          else if (clock.stage === 'timeup') figure.pose({ ...jumpPose(frac(t / 0.72), 105), armL: 2.6, armR: 2.6 });
          else figure.pose({ ...jumpPose(frac(t / period + phase), 95 * reach * energy), tilt: Math.sin(t * 2 + phase * 9) * 0.08 });
        }
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
