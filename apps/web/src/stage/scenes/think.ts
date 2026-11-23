import { Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, darken } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, TAU, celebratePose, frac, idlePose, jumpPose, packTeams, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const FLOOR = '#7b4bd6';
const FLOOR_LIGHT = '#9468ea';
const EUREKA_FROM = 0.7;
const EUREKA_TO = 0.94;
/** Head widths of clear space the thought bubble needs above a character. */
const BUBBLE_ROOM = 0.86;

function symbol(text: string, fill: string): Text {
  const mark = new Text({ text, style: { fontFamily: 'Lilita One', fontSize: 46, fill, stroke: { color: INK, width: 5, join: 'round' } }, resolution: 2 });
  mark.anchor.set(0.5);
  return mark;
}

function createBubble() {
  const view = new Container();
  const cloud = new Graphics();
  const draw = (fill: string) => {
    cloud.clear();
    cloud.circle(-24, 50, 5.5).fill(fill).stroke({ color: INK, width: 3.5 });
    cloud.circle(-13, 37, 9).fill(fill).stroke({ color: INK, width: 3.5 });
    cloud.ellipse(0, 0, 41, 33).fill(fill).stroke({ color: INK, width: 4.5 });
  };
  const question = symbol('?', '#7b4bd6');
  const eureka = symbol('!', '#ff7a1a');
  view.addChild(cloud, question, eureka);
  let lit: boolean | null = null;
  return {
    view,
    question,
    eureka,
    show(isEureka: boolean) {
      if (lit === isEureka) return;
      lit = isEureka;
      draw(isEureka ? '#ffc93c' : CREAM);
      question.visible = !isEureka;
      eureka.visible = isEureka;
    },
  };
}

export const think: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(48);
  const root = new Container();
  const backdrop = new Container();
  const floor = new Graphics();
  const crowd = new Container();
  const bubbles = new Container();
  root.addChild(backdrop, floor, crowd, bubbles);
  stage.addChild(root);

  const drifters = Array.from({ length: 12 }, (_, i) => {
    const mark = new Text({ text: i % 4 === 3 ? '!' : '?', style: { fontFamily: 'Lilita One', fontSize: 120, fill: CREAM }, resolution: 1 });
    mark.anchor.set(0.5);
    mark.alpha = 0.3;
    backdrop.addChild(mark);
    return { mark, x: random(), offset: random(), speed: 0.025 + random() * 0.03, sway: random() * TAU, scale: 0.45 + random() * 0.8 };
  });

  const thinkers = teams.map((team) =>
    team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      const bubble = createBubble();
      crowd.addChild(figure.view);
      bubbles.addChild(bubble.view);
      return { figure, bubble, phase: random(), period: 3.4 + random() * 2.6, side: random() < 0.5 ? -1 : 1 };
    }),
  );

  let t = 0;
  let size = '';
  let headPx = 40;
  let dims = { w: 0, h: 0 };

  function layout(w: number, h: number): void {
    dims = { w, h };
    const top = h * 0.2;
    const packing = packTeams(
      teams.map((team) => team.characters.length),
      { x: w * 0.02, y: top, w: w * 0.96, h: h * 0.985 - top },
      { topRoom: BODY_HEIGHT + BUBBLE_ROOM, rowPitch: ROW_CLEAR + BUBBLE_ROOM, bottomRoom: TAG_HEIGHT + 0.2, maxHeadPx: Math.min(150, h * 0.17) },
    );
    headPx = packing.headPx;
    const backFeet = Math.min(...packing.zones.flatMap((zone) => zone.slots.map((slot) => slot.y)), h * 0.82);
    const floorTop = backFeet - headPx * 0.3;

    floor.clear();
    floor.rect(0, floorTop, w, h - floorTop).fill(FLOOR);
    const tile = Math.max(40, w / 16);
    for (let x = 0, i = 0; x < w; x += tile, i++) {
      if (i % 2 === 0) floor.rect(x, floorTop, tile, h - floorTop).fill({ color: FLOOR_LIGHT, alpha: 0.55 });
    }
    floor.rect(0, floorTop - 2, w, 5).fill(INK);
    packing.zones.forEach((zone, i) => {
      const team = teams[i]!;
      if (zone.slots.length === 0) return;
      const xs = zone.slots.map((slot) => slot.x);
      const ys = zone.slots.map((slot) => slot.y);
      const pad = headPx * 0.72;
      const x0 = Math.min(...xs) - pad;
      const y0 = Math.min(...ys) - headPx * 0.2;
      floor
        .roundRect(x0, y0, Math.max(...xs) - Math.min(...xs) + pad * 2, Math.max(...ys) - y0 + headPx * 0.14, headPx * 0.22)
        .fill({ color: team.color, alpha: 0.9 })
        .stroke({ color: darken(team.color, 0.5), width: 3.5 });
      zone.slots.forEach((slot, k) => {
        const thinker = thinkers[i]![k]!;
        thinker.figure.view.position.set(slot.x, slot.y);
        thinker.figure.setHeadSize(headPx);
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
      const unit = headPx / 100;

      for (const d of drifters) {
        const rise = frac(d.offset + t * d.speed);
        d.mark.position.set(d.x * dims.w + Math.sin(t * 0.6 + d.sway) * dims.w * 0.02, dims.h * (1.05 - rise * 1.15));
        d.mark.rotation = Math.sin(t * 0.8 + d.sway) * 0.25;
        d.mark.scale.set(d.scale * Math.max(0.35, dims.h / 900));
      }

      for (const team of thinkers) {
        for (const { figure, bubble, phase, period, side } of team) {
          const feet = figure.view.position;
          const u = frac(t / period + phase);
          const eureka = clock.stage === 'timeup' || (clock.stage !== 'countdown' && u >= EUREKA_FROM && u < EUREKA_TO);
          bubble.show(eureka);

          let lift = 0;
          if (clock.stage === 'timeup') {
            const pose = celebratePose(t, phase);
            lift = pose.lift ?? 0;
            figure.pose(pose);
          } else if (eureka) {
            const pose = jumpPose(frac(((u - EUREKA_FROM) / (EUREKA_TO - EUREKA_FROM)) * 2), 46);
            lift = pose.lift ?? 0;
            figure.pose({ ...pose, armL: 2.5, armR: 2.5 });
          } else {
            const idle = idlePose(t, phase);
            const pondering = clock.stage !== 'countdown';
            figure.pose({
              ...idle,
              tilt: Math.sin(t * 1.3 + phase * TAU) * (pondering ? 0.17 : 0.05),
              armL: side < 0 && pondering ? 2.75 : 0.25,
              armR: side > 0 && pondering ? 2.75 : 0.25,
            });
          }

          const pop = eureka && clock.stage !== 'timeup' ? 1 + 0.25 * Math.max(0, 1 - ((u - EUREKA_FROM) / 0.06)) : 1;
          const float = Math.sin(t * 2.2 + phase * TAU) * 5;
          bubble.view.position.set(feet.x + side * 26 * unit, feet.y - (190 + float + lift) * unit);
          bubble.view.scale.set(unit * pop * side, unit * pop);
          // The bubble is mirrored for characters thinking to their left; un-mirror the glyphs.
          bubble.question.scale.x = side;
          bubble.eureka.scale.x = side;
          bubble.question.rotation = Math.sin(t * 3 + phase * TAU) * 0.2;
        }
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
