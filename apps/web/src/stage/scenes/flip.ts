import { Container, Graphics } from 'pixi.js';
import { CREAM, INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, TAU, celebratePose, clamp01, frac, idlePose, packTeams, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const WALL = '#ffeccb';
const WALL_STRIPE = '#ffe0b0';
const FLOOR = '#ffd9a0';
const FLOOR_DARK = '#f3cd8b';
const WOOD = '#f1c27d';
const WATER = '#4aa8ff';
const GOLD = '#ffd23f';
const SLOTS = 8;
const PER_ROW = 4;
const WIND_S = 0.35;
const FLIGHT_S = 0.95;
const HOLD_S = 0.7;
/** Head-heights of room reserved above each team's characters for its table. */
const TABLE_ROOM = 1.1;
/** Cup and bottle are drawn about 44 units wide and 36 tall, centered, with the base this far below the center. */
const CUP = { base: 16, side: 17, height: 36 };
const BOTTLE = { base: 22, side: 10 };

function drawCup(color: string): Graphics {
  return new Graphics()
    .poly([-20, -16, 20, -16, 14, 16, -14, 16])
    .fill(color)
    .stroke({ color: INK, width: 4, join: 'round' })
    .poly([-17.5, -4, 17.5, -4, 16, 5, -16, 5])
    .fill(CREAM)
    .roundRect(-22, -20, 44, 7, 3.5)
    .fill(lighten(color, 0.45))
    .stroke({ color: INK, width: 3.5 });
}

function drawBottle(color: string): Graphics {
  return new Graphics()
    .roundRect(-5, -23, 10, 12, 3)
    .fill('#d8f1ff')
    .stroke({ color: INK, width: 3.5 })
    .roundRect(-10, -14, 20, 36, 7)
    .fill('#d8f1ff')
    .stroke({ color: INK, width: 4 })
    .roundRect(-8, 3, 16, 17, 5)
    .fill(WATER)
    .roundRect(-6.5, -28, 13, 7, 2.5)
    .fill(color)
    .stroke({ color: INK, width: 3.5 });
}

function drawStar(): Graphics {
  const star = new Graphics();
  const points = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? 7 : 20;
    return [Math.cos((i / 16) * TAU) * r, Math.sin((i / 16) * TAU) * r];
  }).flat();
  star.poly(points).fill(GOLD).stroke({ color: INK, width: 3.5, join: 'round' });
  return star;
}

const drawBall = (): Graphics => new Graphics().circle(0, 0, 7).fill('#fff').stroke({ color: INK, width: 3 });

export const flip: SceneFactory = ({ stage, teams, getClock }) => {
  const root = new Container();
  const ground = new Graphics();
  const cupLayer = new Container();
  const crowd = new Container();
  const flyLayer = new Container();
  crowd.sortableChildren = true;
  cupLayer.sortableChildren = true;
  root.addChild(ground, cupLayer, crowd, flyLayer);
  stage.addChild(root);

  const squads = teams.map((team, teamIndex) => {
    const random = seeded(71 + teamIndex * 13);
    const ball = drawBall();
    cupLayer.addChild(ball);
    const stacked = Array.from({ length: SLOTS }, (_, k) => {
      const cup = drawCup(team.color);
      cup.zIndex = k < PER_ROW ? 1 : 0;
      cupLayer.addChild(cup);
      return { cup, shownAt: -Infinity, shown: false, tilt: (random() - 0.5) * 0.18 };
    });
    const count = team.characters.length;
    const throwers = team.characters.map((character, i) => {
      const figure = createBobblehead(character, team);
      const cup = drawCup(team.color);
      const bottle = drawBottle(team.color);
      const star = drawStar();
      crowd.addChild(figure.view);
      flyLayer.addChild(cup, bottle, star);
      return {
        figure,
        cup,
        bottle,
        star,
        // Evenly spread starts keep flights overlapping in time instead of bunching up.
        phase: (i + random() * 0.6) / count + teamIndex * 0.37,
        period: 2.2 + random() * 0.4,
        seed: teamIndex * 977 + i * 131,
        cycle: -1,
        throwing: { x: 0, bottle: false, flips: 1, hit: true, dir: 1 },
      };
    });
    const ballPeriod = 3.6 + random() * 1.6;
    return { team, zone: { x: 0, w: 0 }, tableTop: 0, ball, stacked, throwers, goal: 0.85 + random() * 0.15, ballPhase: random(), ballPeriod };
  });

  let t = 0;
  let size = '';
  let headPx = 40;
  let s = 1;
  let pitch = 30;
  let canvasH = 0;
  let cupH = 36;

  function layout(w: number, h: number): void {
    canvasH = h;
    const packing = packTeams(
      squads.map((squad) => squad.throwers.length),
      { x: 0, y: h * 0.13, w, h: h * 0.86 },
      { topRoom: BODY_HEIGHT + 0.2 + TABLE_ROOM, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.2, maxHeadPx: h * 0.3, cellW: 1.15 },
    );
    headPx = packing.headPx;
    pitch = (packing.zones[0]!.w * 0.88) / (PER_ROW + 0.5);
    s = Math.min((headPx * 0.42) / CUP.height, pitch / 46);
    cupH = CUP.height * s;
    const depth = cupH * 2.1;
    const lip = Math.max(5, headPx * 0.08);

    squads.forEach((squad, i) => {
      const zone = packing.zones[i]!;
      const crowdTop = Math.min(...zone.slots.map((slot) => slot.y)) - (BODY_HEIGHT + 0.1) * headPx;
      squad.tableTop = Math.max(h * 0.03, crowdTop - headPx * 0.1 - depth - lip);
      squad.zone = { x: zone.x, w: zone.w };
    });
    const horizon = Math.max(h * 0.14, Math.min(h * 0.32, Math.min(...squads.map((squad) => squad.tableTop)) + depth * 0.6));

    ground.clear().rect(0, 0, w, horizon).fill(WALL);
    for (let x = 0; x < w; x += headPx * 1.2) ground.rect(x, 0, headPx * 0.6, horizon).fill(WALL_STRIPE);
    ground
      .rect(0, horizon - 4, w, 6)
      .fill(darken(WALL_STRIPE, 0.15))
      .rect(0, horizon, w, h - horizon)
      .fill(FLOOR);
    for (let i = 0; i < 9; i++) {
      ground.ellipse((w / 8) * i, horizon + (h - horizon) * (0.2 + (i % 4) * 0.22), w * 0.08, (h - horizon) * 0.05).fill({ color: FLOOR_DARK, alpha: 0.7 });
    }
    const flagW = headPx * 0.5;
    const swag = Math.max(flagW * 4, w / 4);
    const stringY = (x: number): number => h * 0.015 + Math.sin(((x % swag) / swag) * Math.PI) * h * 0.035;
    ground.moveTo(0, stringY(0));
    for (let x = 0; x <= w; x += 8) ground.lineTo(x, stringY(x));
    ground.stroke({ color: INK, width: 3 });
    for (let i = 0, x = flagW * 0.3; x < w; i++, x += flagW * 1.15) {
      const y = stringY(x);
      ground
        .poly([x, y, x + flagW, y, x + flagW / 2, y + flagW * 1.2])
        .fill(i % 4 === 3 ? GOLD : teams[i % teams.length]!.color)
        .stroke({ color: INK, width: 3, join: 'round' });
    }

    squads.forEach((squad, i) => {
      const zone = packing.zones[i]!;
      const x = zone.x + zone.w * 0.03;
      const tw = zone.w * 0.94;
      ground
        .roundRect(x, squad.tableTop, tw, depth, 6)
        .fill(WOOD)
        .stroke({ color: INK, width: 4.5 })
        .rect(x + 2, squad.tableTop + depth, tw - 4, lip)
        .fill(darken(squad.team.color, 0.1))
        .stroke({ color: INK, width: 4.5 });
      squad.stacked.forEach((slot, k) => {
        const front = k < PER_ROW;
        const col = k % PER_ROW;
        const baseY = squad.tableTop + cupH * (front ? 1.8 : 1.05);
        slot.cup.position.set(zone.x + zone.w / 2 + (col - (PER_ROW - 1) / 2 + (front ? -0.25 : 0.25)) * pitch, baseY - CUP.base * s);
      });
      squad.throwers.forEach((thrower, k) => {
        const spot = zone.slots[k]!;
        thrower.figure.view.position.set(spot.x, spot.y);
        thrower.figure.view.zIndex = spot.y;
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
      if (clock.stage !== 'paused') t += dt;
      const progress = progressOf(clock);
      const playing = clock.stage === 'running' || clock.stage === 'paused';

      for (const squad of squads) {
        const landY = squad.tableTop + cupH * 1.5;
        const count = Math.round(SLOTS * clamp01(progress * squad.goal));
        squad.stacked.forEach((slot, k) => {
          const shown = k < count;
          if (shown && !slot.shown) slot.shownAt = t;
          slot.shown = shown;
          slot.cup.visible = shown;
          const pop = Math.max(0, 1 - (t - slot.shownAt) / 0.35);
          slot.cup.scale.set(s * (1 + 0.3 * Math.sin(pop * Math.PI)));
          slot.cup.rotation = slot.tilt;
        });

        const beat = t / squad.ballPeriod + squad.ballPhase;
        const rise = frac(beat) / 0.3;
        squad.ball.visible = playing && count > 0 && rise < 1;
        const catcher = squad.stacked[Math.floor(beat) % count || 0]!;
        squad.ball.scale.set(s * 1.3);
        squad.ball.position.set(catcher.cup.x, catcher.cup.y - (CUP.base * 1.6 + Math.sin(rise * Math.PI) * 60) * s);

        for (const thrower of squad.throwers) {
          const { figure, cup, bottle, star, phase, period, throwing } = thrower;
          const feet = figure.view.position;
          const hold = { x: feet.x + headPx * 0.62, y: feet.y - headPx * 1.15 };
          const beatT = t / period + phase;
          const ts = frac(beatT) * period;
          cup.visible = bottle.visible = star.visible = false;

          if (!playing) {
            figure.pose(clock.stage === 'timeup' ? celebratePose(t, phase) : { ...idlePose(t, phase), armR: 1.6 });
            if (clock.stage === 'countdown') {
              cup.visible = true;
              cup.position.set(hold.x, hold.y);
              cup.scale.set(s);
              cup.rotation = 0;
            }
            continue;
          }

          const cycle = Math.floor(beatT);
          if (cycle !== thrower.cycle) {
            thrower.cycle = cycle;
            const random = seeded(thrower.seed + cycle * 17 + 5);
            const isBottle = random() < 0.22;
            throwing.x = squad.zone.x + squad.zone.w * (0.12 + random() * 0.76);
            throwing.bottle = isBottle;
            throwing.flips = 1 + (random() < 0.5 ? 1 : 0);
            throwing.hit = random() < (isBottle ? 0.55 : 0.75);
            throwing.dir = random() < 0.5 ? -1 : 1;
          }

          const obj = throwing.bottle ? bottle : cup;
          const shape = throwing.bottle ? BOTTLE : CUP;
          const sinceLand = ts - WIND_S - FLIGHT_S;
          obj.visible = ts < WIND_S + FLIGHT_S + HOLD_S;
          obj.alpha = 1;
          obj.scale.set(s);

          if (ts < WIND_S) {
            const wind = ts / WIND_S;
            figure.pose({ armR: 1.1 - wind * 0.8, armL: 0.4, lean: -0.08 * wind, squash: 1 - 0.05 * wind, bob: 1 });
            obj.position.set(hold.x, hold.y + headPx * 0.1 * wind);
            obj.rotation = 0;
          } else if (sinceLand < 0) {
            const f = (ts - WIND_S) / FLIGHT_S;
            figure.pose({ armR: 0.3 + clamp01(f * 4) * 2.5, armL: 0.5, lean: 0.12 * (1 - clamp01(f)), bob: 2 });
            const fromY = hold.y + headPx * 0.1;
            const toY = landY - shape.base * s;
            const mid = (fromY + toY) / 2;
            const arc = Math.max(headPx * 0.3, Math.min(Math.max(headPx * 2.2, canvasH * 0.3) + Math.abs(toY - fromY) * 0.3, mid - canvasH * 0.05));
            obj.position.set(hold.x + (throwing.x - hold.x) * f, fromY + (toY - fromY) * f - Math.sin(f * Math.PI) * arc);
            obj.rotation = throwing.flips * TAU * f * throwing.dir;
          } else {
            const tip = throwing.hit ? 0 : clamp01((sinceLand - 0.05) / 0.25);
            const settle = Math.exp(-sinceLand * 9) * Math.cos(sinceLand * 22) * 0.22;
            const rest = shape.base + (shape.side - shape.base) * tip;
            figure.pose({ armR: 2.8 - clamp01(sinceLand / HOLD_S) * 1.8, armL: throwing.hit ? 2.6 : 0.5, bob: 2, tilt: throwing.hit ? 0 : 0.08 });
            obj.scale.set(s * (1 + settle * (1 - tip)), s * (1 - settle * (1 - tip)));
            obj.position.set(throwing.x, landY - rest * s * (1 - settle * (1 - tip)));
            obj.rotation = throwing.flips * TAU * throwing.dir + throwing.dir * tip * 1.5;
            obj.alpha = clamp01((HOLD_S - sinceLand) / 0.25);
            if (throwing.hit && sinceLand < 0.55) {
              const burst = sinceLand / 0.55;
              star.visible = true;
              star.position.set(throwing.x, landY - 30 * s);
              star.scale.set(s * (0.5 + burst * 1.4));
              star.rotation = burst * 1.6;
              star.alpha = 1 - burst;
            }
          }
          if (ts >= WIND_S + FLIGHT_S + HOLD_S) figure.pose({ ...idlePose(t, phase), armR: 1.1 });
        }
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
