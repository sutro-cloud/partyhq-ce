import { Container, Graphics, Text } from 'pixi.js';
import { INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, TAU, celebratePose, frac, idlePose, jumpPose, packTeams, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const TABLE = '#c98a4b';
const FLOOR = '#f2c98a';
const ACCENTS = ['#ffc93c', '#3fc1ff', '#ff6b9a'];
const ROWS = [4, 3, 2, 1];
const CUPS = 10;
const SLIP_LEN = 0.5;
const DROP = 2.4;

/** Cup index → pyramid row (0 is the bottom) and column within that row. */
const SPOTS = ROWS.flatMap((count, row) => Array.from({ length: count }, (_, col) => ({ row, col, count })));

export const build: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(23);
  const root = new Container();
  const floor = new Graphics();
  const tables = new Graphics();
  const ghosts = new Graphics();
  const cupLayer = new Container();
  const crowd = new Container();
  root.addChild(floor, tables, ghosts, cupLayer, crowd);
  stage.addChild(root);

  const builders = teams.map((team) => {
    const star = new Text({
      text: '★',
      style: { fontFamily: 'Lilita One', fontSize: 64, fill: '#ffc93c', stroke: { color: INK, width: 6, join: 'round' } },
      resolution: 2,
    });
    star.anchor.set(0.5);
    star.visible = false;
    const cups = SPOTS.map(() => new Graphics());
    cupLayer.addChild(...cups, star);
    const members = team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      crowd.addChild(figure.view);
      return { figure, phase: random() };
    });
    return {
      team,
      cups,
      star,
      members,
      tempo: 0.78 + random() * 0.22,
      slip: random() < 0.75 ? 6 + Math.floor(random() * 3) : -1,
      slipDir: random() < 0.5 ? -1 : 1,
      phase: random() * TAU,
      cx: 0,
      baseY: 0,
    };
  });

  let t = 0;
  let size = '';
  let cup = { w: 40, h: 32 };
  let headPx = 40;

  function drawCup(g: Graphics, fill: string, w: number, h: number): void {
    const top = w * 0.74;
    g.clear();
    g.poly([-top / 2, -h, top / 2, -h, w / 2, 0, -w / 2, 0])
      .fill(fill)
      .stroke({ color: INK, width: 4, join: 'round' });
    g.rect(-top / 2 + 5, -h + 4, top - 10, h * 0.16).fill({ color: lighten(fill, 0.55), alpha: 0.8 });
    g.rect(-w / 2 + 2, -h * 0.2, w - 4, h * 0.2 - 2).fill(darken(fill, 0.25));
  }

  function layout(w: number, h: number): void {
    const packing = packTeams(
      teams.map((team) => team.characters.length),
      { x: w * 0.02, y: h * 0.52, w: w * 0.96, h: h * 0.465 },
      { topRoom: BODY_HEIGHT, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.2, maxHeadPx: Math.min(170, h * 0.2), singleRow: true, cellW: 1.15 },
    );
    headPx = packing.headPx;
    const backFeet = Math.min(...packing.zones.flatMap((zone) => zone.slots.map((slot) => slot.y)), h * 0.9);
    const tableTop = backFeet - headPx * (BODY_HEIGHT + 0.14);
    const zoneW = packing.zones[0]?.w ?? w;
    const cupW = Math.min((zoneW * 0.8) / ROWS[0]!, (tableTop - h * 0.05) / (ROWS.length * 0.8), headPx * 0.6);
    cup = { w: cupW, h: cupW * 0.8 };

    floor
      .clear()
      .rect(0, tableTop, w, h - tableTop)
      .fill(FLOOR)
      .rect(0, tableTop - 2, w, 0)
      .fill(INK);
    tables.clear();
    ghosts.clear();
    packing.zones.forEach((zone, i) => {
      const unit = builders[i]!;
      const cx = zone.x + zone.w / 2;
      unit.cx = cx;
      unit.baseY = tableTop;
      const tw = Math.min(zone.w * 0.92, cup.w * ROWS[0]! + headPx * 1.2);
      const leg = headPx * 0.2;
      for (const side of [-1, 1])
        tables
          .rect(cx + side * (tw / 2 - leg * 1.6) - leg / 2, tableTop, leg, backFeet - tableTop + headPx * 0.3)
          .fill(darken(TABLE, 0.3))
          .stroke({ color: INK, width: 3 });
      tables
        .roundRect(cx - tw / 2, tableTop - 2, tw, headPx * 0.3, headPx * 0.08)
        .fill(TABLE)
        .stroke({ color: INK, width: 4 });
      tables.rect(cx - tw / 2 + 4, tableTop + 2, tw - 8, headPx * 0.07).fill({ color: lighten(TABLE, 0.4), alpha: 0.7 });

      SPOTS.forEach(({ row, col, count }, k) => {
        const x = cx + (col - (count - 1) / 2) * cup.w;
        const y = tableTop - row * cup.h;
        ghosts
          .poly([x - cup.w * 0.37, y - cup.h, x + cup.w * 0.37, y - cup.h, x + cup.w / 2, y, x - cup.w / 2, y])
          .fill({ color: unit.team.color, alpha: 0.12 })
          .stroke({ color: unit.team.color, width: 2.5, alpha: 0.5 });
        drawCup(unit.cups[k]!, k % 3 === 2 ? ACCENTS[(k + i) % 3]! : unit.team.color, cup.w, cup.h);
      });
      unit.star.scale.set(Math.max(0.3, (cup.w * 0.9) / 64));
      zone.slots.forEach((slot, k) => {
        const member = unit.members[k]!;
        member.figure.view.position.set(slot.x, slot.y);
        member.figure.setHeadSize(headPx);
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
      const running = clock.stage === 'running' || clock.stage === 'paused';
      const timeup = clock.stage === 'timeup';
      const p = progressOf(clock);

      for (const unit of builders) {
        const x = timeup ? CUPS : p * CUPS * unit.tempo;
        const inSlip = running && x >= unit.slip + 1 && x < unit.slip + 1 + SLIP_LEN;
        const e = running && unit.slip >= 0 && x >= unit.slip + 1 + SLIP_LEN ? x - SLIP_LEN : inSlip ? unit.slip + 1 : x;
        const done = Math.floor(e);
        const f = frac(e);
        const wobble = running ? Math.sin(t * 2.4 + unit.phase) * (0.01 + 0.03 * p) : 0;
        let dropping = false;

        unit.cups.forEach((g, k) => {
          const { row, col, count } = SPOTS[k]!;
          const placed = timeup || k < done;
          const falling = !timeup && k === done && running && k < CUPS;
          g.visible = placed || falling;
          if (!g.visible) return;
          let ox = 0;
          let oy = 0;
          let rot = 0;
          if (falling) {
            dropping = true;
            oy = -((1 - f) ** 2) * cup.h * DROP;
          } else if (inSlip && k === unit.slip) {
            const u = (x - unit.slip - 1) / SLIP_LEN;
            ox = unit.slipDir * u * cup.w * 1.6;
            oy = u * u * row * cup.h;
            rot = unit.slipDir * u * 3.2;
          } else if (running && k === unit.slip && x < unit.slip + 1 + SLIP_LEN + 0.4) {
            oy = -((1 - (x - unit.slip - 1 - SLIP_LEN) / 0.4) ** 2 * cup.h * 1.2);
          }
          const sway = (inSlip && k === unit.slip ? 0 : wobble) * row * cup.h;
          g.position.set(unit.cx + (col - (count - 1) / 2) * cup.w + ox + sway, unit.baseY - row * cup.h + oy);
          g.rotation = rot || wobble * row * 0.5;
        });

        const complete = timeup || (running && done >= CUPS);
        unit.star.visible = complete;
        if (complete) {
          unit.star.position.set(unit.cx, unit.baseY - ROWS.length * cup.h - cup.w * 0.45);
          unit.star.rotation = Math.sin(t * 3) * 0.2;
          unit.star.scale.set(Math.max(0.3, (cup.w * 0.9) / 64) * (1 + 0.1 * Math.sin(t * 6)));
        }

        const reach = dropping && f < 0.7;
        unit.members.forEach(({ figure, phase }, k) => {
          const idle = idlePose(t, phase);
          if (timeup) return figure.pose(celebratePose(t, phase));
          if (!running) return figure.pose(idle);
          const duo = unit.members.length >= 4 ? 2 : 1;
          if (k < duo) {
            const lean = k === 0 ? 0.05 : -0.05;
            return figure.pose({ ...idle, lean, armL: reach ? 2.9 : 2.0, armR: reach ? 2.9 : 2.0, lift: reach ? 6 * (1 - f) : 0 });
          }
          const cheer = dropping && f < 0.3 ? jumpPose(f / 0.3, 22) : idle;
          const wave = Math.sin(t * 7 + phase * TAU);
          figure.pose({ ...cheer, armL: 1.6 + wave * 0.9, armR: 1.6 - wave * 0.9, tilt: wave * 0.06 });
        });
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
