import { Container, Graphics } from 'pixi.js';
import { CREAM, INK, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, TAU, celebratePose, clamp01, frac, idlePose, packTeams, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const GRASS = '#6fcf4f';
const GRASS_DARK = '#58b93f';
const POST = '#a8603a';
const FLIGHT_S = 0.72;
const WINDUP = 0.3;
const SPLAT_LIFE_S = 2.4;

function drawPie(): Graphics {
  return new Graphics().circle(0, 0, 21).fill('#d98a34').stroke({ color: INK, width: 4 }).circle(0, 0, 14).fill(CREAM).circle(-3, -3, 5).fill('#d81e5b');
}

function drawSplat(random: () => number): Graphics {
  const blobs = Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * TAU + random() * 0.5;
    const reach = 15 + random() * 11;
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, r: 7 + random() * 6 };
  });
  const splat = new Graphics();
  // Ink first, cream on top: overlapping circles then read as one outlined blob.
  splat.circle(0, 0, 21).fill(INK);
  for (const b of blobs) splat.circle(b.x, b.y, b.r + 3.5).fill(INK);
  splat.circle(0, 0, 17.5).fill(CREAM);
  for (const b of blobs) splat.circle(b.x, b.y, b.r).fill(CREAM);
  return splat;
}

export const toss: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(33);
  const root = new Container();
  const ground = new Graphics();
  const targetLayer = new Container();
  const splatLayer = new Container();
  const crowd = new Container();
  const pieLayer = new Container();
  root.addChild(ground, targetLayer, splatLayer, crowd, pieLayer);
  stage.addChild(root);

  const squads = teams.map((team) => {
    const target = new Graphics();
    targetLayer.addChild(target);
    const throwers = team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      const pie = drawPie();
      const splat = drawSplat(random);
      splat.visible = false;
      crowd.addChild(figure.view);
      pieLayer.addChild(pie);
      splatLayer.addChild(splat);
      return {
        figure,
        pie,
        splat,
        phase: random(),
        period: 1.7 + random() * 1.3,
        aim: { angle: random() * TAU, reach: Math.sqrt(random()) * 0.62 },
        landed: { angle: 0, reach: 0 },
        lastCycle: -1,
        hitAt: -Infinity,
      };
    });
    return { team, target, throwers, center: { x: 0, y: 0 }, radius: 40, wobbleAt: -Infinity };
  });

  let t = 0;
  let size = '';
  let headPx = 40;

  function layout(w: number, h: number): void {
    const columns = Math.max(1, squads.length);
    const colW = w / columns;
    const top = h * 0.22;
    const radius = Math.min(colW * 0.34, h * 0.125);
    const horizon = top + radius * 2 + h * 0.08;
    const area = { x: 0, y: horizon - h * 0.02, w, h: h * 0.985 - (horizon - h * 0.02) };
    const packing = packTeams(
      squads.map((squad) => squad.throwers.length),
      area,
      { topRoom: BODY_HEIGHT + 0.2, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.2, maxHeadPx: Math.min(140, h * 0.17), singleRow: true },
    );
    headPx = packing.headPx;

    ground.clear();
    ground.rect(0, horizon, w, h - horizon).fill(GRASS);
    for (let i = 0; i < 7; i++) {
      ground.ellipse((w / 6) * i, horizon + (h - horizon) * (0.3 + (i % 3) * 0.2), w * 0.09, (h - horizon) * 0.06).fill({ color: GRASS_DARK, alpha: 0.6 });
    }
    ground.rect(0, horizon - 2, w, 5).fill(INK);

    squads.forEach((squad, i) => {
      const cx = colW * (i + 0.5);
      const cy = top + radius;
      squad.center = { x: cx, y: cy };
      squad.radius = radius;
      const rings = [
        { r: 1, fill: squad.team.color },
        { r: 0.72, fill: CREAM },
        { r: 0.46, fill: squad.team.color },
        { r: 0.2, fill: lighten(squad.team.color, 0.7) },
      ];
      const post = Math.max(6, radius * 0.16);
      squad.target.clear();
      squad.target
        .roundRect(-post / 2, 0, post, horizon - cy + 6, post / 2)
        .fill(POST)
        .stroke({ color: INK, width: 3.5 });
      for (const ring of rings)
        squad.target
          .circle(0, 0, radius * ring.r)
          .fill(ring.fill)
          .stroke({ color: INK, width: ring.r === 1 ? 5 : 3 });
      squad.target.position.set(cx, cy);

      packing.zones[i]!.slots.forEach((slot, k) => {
        const thrower = squad.throwers[k]!;
        thrower.figure.view.position.set(slot.x, slot.y);
        thrower.figure.setHeadSize(headPx);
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
      const frozen = clock.stage === 'paused';
      if (!frozen) t += dt;
      const unit = headPx / 100;

      for (const squad of squads) {
        const wobble = Math.max(0, 1 - (t - squad.wobbleAt) / 0.35);
        squad.target.scale.set(1 + Math.sin(wobble * Math.PI * 3) * 0.06 * wobble);

        for (const thrower of squad.throwers) {
          const { figure, pie, splat, phase, period, aim, landed } = thrower;
          const feet = figure.view.position;
          const hold = { x: feet.x + headPx * 0.62, y: feet.y - headPx * 1.02 };
          const onTarget = (spot: { angle: number; reach: number }) => ({
            x: squad.center.x + Math.cos(spot.angle) * spot.reach * squad.radius,
            y: squad.center.y + Math.sin(spot.angle) * spot.reach * squad.radius,
          });
          const hit = onTarget(aim);
          const mark = onTarget(landed);
          pie.scale.set(unit);
          splat.position.set(mark.x, mark.y);
          const age = (t - thrower.hitAt) / SPLAT_LIFE_S;
          splat.visible = age < 1;
          splat.alpha = clamp01((1 - age) * 6);
          splat.scale.set(unit * Math.min(1, 0.4 + age * 14) * Math.max(0.6, squad.radius / (headPx * 0.9)) * 0.75);

          if (clock.stage === 'countdown') {
            figure.pose({ ...idlePose(t, phase), armR: 2.5 });
            pie.visible = true;
            pie.position.set(hold.x, hold.y - headPx * 0.25);
            pie.rotation = 0;
            continue;
          }
          if (clock.stage === 'timeup') {
            figure.pose(celebratePose(t, phase));
            pie.visible = false;
            continue;
          }

          const beat = t / period + phase;
          const cycle = Math.floor(beat);
          const u = frac(beat);
          const flight = FLIGHT_S / period;
          if (u < WINDUP) {
            const wind = u / WINDUP;
            figure.pose({ armR: 1.2 + wind * 1.7, armL: 0.4, lean: -0.1 * wind, squash: 1 - 0.05 * wind, bob: 1 });
            pie.visible = true;
            pie.position.set(hold.x - headPx * 0.12 * wind, hold.y - headPx * 0.3 * wind);
            pie.rotation = 0;
          } else {
            const f = (u - WINDUP) / flight;
            const swing = clamp01(f * 2.5);
            figure.pose({ armR: 2.9 - swing * 2.3, armL: 0.5, lean: 0.14 * (1 - clamp01(f)), bob: 2 });
            if (f < 1) {
              const fromX = hold.x - headPx * 0.12;
              const fromY = hold.y - headPx * 0.3;
              const arc = Math.sin(f * Math.PI) * (Math.abs(hit.y - fromY) * 0.28 + headPx * 0.5);
              pie.visible = true;
              pie.position.set(fromX + (hit.x - fromX) * f, fromY + (hit.y - fromY) * f - arc);
              pie.rotation = f * TAU * 1.5;
              pie.scale.set(unit * (1 - 0.35 * f));
            } else {
              pie.visible = false;
              if (thrower.lastCycle !== cycle && !frozen) {
                thrower.lastCycle = cycle;
                thrower.hitAt = t;
                squad.wobbleAt = t;
                // The splat stays where this pie landed while the next throw aims somewhere new.
                thrower.landed = { ...aim };
                aim.angle = (aim.angle + 2.4) % TAU;
              }
            }
          }
        }
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
