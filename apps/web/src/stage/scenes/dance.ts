import { Container, Graphics } from 'pixi.js';
import { INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import type { Pose } from './bobblehead.ts';
import { ROW_CLEAR, TAU, celebratePose, clamp01, idlePose, packTeams, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const WALL = '#2b1450';
const FLOOR = '#1d0d3a';
const NEON = ['#ff3d9a', '#3de0ff', '#ffe14d', '#8dff4d', '#b06bff'];
const NOTE_COLORS = ['#ffe14d', '#ff7ab8', '#5ee0ff', '#8dff6b', '#ffa23d'];
const NOTES = 10;
const FALL = 0.07;
const GLINTS = 10;

type Note = { g: Graphics; th: number; ox: number; oy: number; lx: number; ly: number; spin: number; rot: number };
type Dancer = { figure: ReturnType<typeof createBobblehead>; phase: number; move: number; rate: number; x: number; y: number; notes: Note[] };

function groove(move: number, b: number, amp: number): Pose {
  const s = Math.sin(b * Math.PI);
  switch (move) {
    case 0:
      return { lean: s * 0.22 * amp, tilt: s * 0.14 * amp, stride: s * 0.4, armL: 1.3 + s, armR: 1.3 - s, bob: 3 * Math.abs(s) };
    case 1:
      return { armL: 1.4 + 1.6 * Math.max(0, s), armR: 1.4 + 1.6 * Math.max(0, -s), bob: 4 * Math.abs(s), squash: 1 - 0.05 * Math.abs(s) };
    case 2:
      return { tilt: Math.sin(b * Math.PI * 0.5) * 0.5 * amp, armL: 1.6, armR: 1.6, squash: 1 + 0.06 * s, stride: s * 0.3 };
    default:
      return { lift: 38 * amp * Math.abs(s), squash: 1 - 0.12 * (1 - Math.abs(s)), armL: 2.2, armR: 2.2, stride: 0.3 * Math.abs(s) };
  }
}

export const dance: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(55);
  const root = new Container();
  const floor = new Graphics();
  const tiles = new Container();
  const beams = new Graphics();
  const litter = new Container();
  const crowd = new Container();
  const air = new Container();
  const ball = new Graphics();
  const glints = new Container();
  root.addChild(floor, tiles, beams, litter, crowd, air, ball, glints);
  stage.addChild(root);

  const sparks = Array.from({ length: GLINTS }, () => {
    const g = new Graphics().circle(0, 0, 1).fill('#ffffff');
    glints.addChild(g);
    return { g, nx: random(), ny: random() };
  });

  const dancers: Dancer[] = teams.flatMap((team, i) =>
    team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      crowd.addChild(figure.view);
      const notes = Array.from({ length: NOTES }, (_, k): Note => {
        const g = new Graphics();
        litter.addChild(g);
        const side = k % 4 === 3;
        const sign = random() < 0.5 ? -1 : 1;
        return {
          g,
          th: (k + 0.1 + random() * 0.8) / NOTES,
          ox: side ? sign * (0.42 + random() * 0.1) : (random() - 0.5) * 0.8,
          oy: side ? -(1.15 + random() * 0.4) : -(0.25 + random() * 0.5),
          lx: sign * (0.3 + random() * 0.9),
          ly: -0.05 + random() * 0.3,
          spin: (random() - 0.5) * 9,
          rot: (random() - 0.5) * 0.8,
        };
      });
      // Teams shake notes off at different speeds, so the leader changes mid-game.
      const rate = 0.82 + ((i * 0.37 + random() * 0.3) % 0.4);
      return { figure, phase: random(), move: Math.floor(random() * 4), rate, x: 0, y: 0, notes };
    }),
  );

  let t = 0;
  let size = '';
  let head = 60;
  let floorTop = 0;
  let cols = 1;
  let rows = 1;
  let tileW = 40;
  let tileH = 20;
  let ballX = 0;
  let ballY = 0;
  let ballR = 10;

  function layout(w: number, h: number): void {
    const packing = packTeams(
      teams.map((team) => team.characters.length),
      { x: w * 0.03, y: h * 0.17, w: w * 0.94, h: h * 0.83 },
      { topRoom: BODY_HEIGHT + 0.4, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.25, maxHeadPx: Math.min(150, h * 0.17) },
    );
    head = packing.headPx;
    const backFeet = Math.min(...packing.zones.flatMap((zone) => zone.slots.map((slot) => slot.y)), h * 0.8);
    floorTop = Math.max(h * 0.24, backFeet - head * 0.85);
    tileW = Math.max(30, w / 14);
    tileH = tileW * 0.5;
    cols = Math.ceil(w / tileW);
    rows = Math.ceil((h - floorTop) / tileH);

    floor
      .clear()
      .rect(0, 0, w, floorTop)
      .fill(WALL)
      .rect(0, floorTop, w, h - floorTop)
      .fill(FLOOR);
    for (let r = 0; r <= rows; r++) floor.rect(0, floorTop + r * tileH - 1.5, w, 3).fill({ color: INK, alpha: 0.8 });
    for (let c = 0; c <= cols; c++) floor.rect(c * tileW - 1.5, floorTop, 3, h - floorTop).fill({ color: INK, alpha: 0.8 });
    floor.rect(0, floorTop - 2, w, 4).fill(INK);

    for (const old of tiles.removeChildren()) old.destroy();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        tiles.addChild(new Graphics().rect(c * tileW + 2, floorTop + r * tileH + 2, tileW - 4, tileH - 4).fill('#ffffff'));
      }
    }

    ballX = w / 2;
    ballR = Math.min(h * 0.06, 42);
    ballY = ballR * 1.5;
    ball
      .clear()
      .rect(ballX - 1.5, 0, 3, ballY)
      .fill(INK);
    ball.circle(ballX, ballY, ballR).fill('#d6dff2').stroke({ color: INK, width: 4 });
    for (const k of [-0.5, 0, 0.5])
      ball.ellipse(ballX + k * ballR * 0.4, ballY, ballR * (1 - Math.abs(k) * 0.8), ballR).stroke({ color: darken('#d6dff2', 0.4), width: 1.5 });
    for (const k of [-0.5, 0, 0.5]) ball.rect(ballX - ballR, ballY + k * ballR - 0.75, ballR * 2, 1.5).fill({ color: darken('#d6dff2', 0.4), alpha: 0.6 });
    ball.circle(ballX - ballR * 0.35, ballY - ballR * 0.35, ballR * 0.2).fill('#ffffff');

    for (const spark of sparks) {
      spark.g.position.set(spark.nx * w, spark.ny * (h * 0.55));
      spark.g.scale.set(Math.max(1.5, w / 260));
    }

    const s = Math.max(7, head * 0.24);
    let n = 0;
    packing.zones.forEach((zone, i) => {
      zone.slots.forEach((slot, k) => {
        const dancer = dancers[n++]!;
        dancer.x = slot.x;
        dancer.y = slot.y;
        dancer.figure.view.position.set(slot.x, slot.y);
        dancer.figure.setHeadSize(head);
        dancer.notes.forEach((note, j) => {
          const color = NOTE_COLORS[(i + k + j) % NOTE_COLORS.length]!;
          note.g
            .clear()
            .roundRect(-s / 2, -s / 2, s, s, s * 0.12)
            .fill(color)
            .rect(-s / 2, -s / 2, s, s * 0.22)
            .fill(darken(color, 0.15))
            .roundRect(-s / 2, -s / 2, s, s, s * 0.12)
            .stroke({ color: INK, width: Math.max(1.5, s * 0.14) });
        });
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
      const p = progressOf(clock);
      const live = clock.stage === 'running' || clock.stage === 'paused';
      const b = t * 2;
      const amp = 0.85 + 0.3 * p;

      const glow = clock.stage === 'countdown' ? 0.35 : 1;
      tiles.children.forEach((tile, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const wave = 0.5 + 0.5 * Math.sin(b * Math.PI + (c + r) * 0.8);
        tile.tint = NEON[(c + r * 2 + Math.floor(b / 2)) % NEON.length]!;
        tile.alpha = (0.1 + 0.55 * wave) * glow;
      });

      beams.clear();
      const beamAlpha = (clock.stage === 'countdown' ? 0.08 : 0.2) * (0.8 + 0.2 * Math.sin(b * Math.PI));
      [0.12, 0.5, 0.88].forEach((ox, k) => {
        const x0 = ox * width;
        const tx = x0 + Math.sin(t * 0.9 + k * 2.1) * width * 0.38;
        const reach = width * 0.09;
        beams
          .poly([x0 - 3, 0, x0 + 3, 0, tx + reach, height * 0.97, tx - reach, height * 0.97])
          .fill({ color: lighten(NEON[(k * 2) % NEON.length]!, 0.3), alpha: beamAlpha });
      });
      sparks.forEach((spark, i) => {
        spark.g.alpha = Math.max(0, Math.sin(t * 3 + i * 2.3)) * glow;
      });

      for (const dancer of dancers) {
        const { figure, phase, move, rate, notes } = dancer;
        let pose: Pose;
        if (clock.stage === 'countdown') pose = idlePose(t, phase);
        else if (clock.stage === 'timeup') pose = celebratePose(t, phase);
        else pose = groove(move, b + phase * 0.3, amp);
        figure.pose(pose);

        const eff = clamp01(p * rate);
        const tilt = pose.tilt ?? 0;
        const lift = ((pose.lift ?? 0) * head) / 100;
        const shake = live ? 1 : 0.3;
        for (const note of notes) {
          const age = (eff - note.th) / FALL;
          const g = note.g;
          if (age <= 0) {
            const hgt = -note.oy * head;
            const jx = Math.sin(t * 17 + note.th * 40) * head * 0.025 * shake;
            const jy = Math.cos(t * 13 + note.th * 30) * head * 0.02 * shake;
            g.position.set(dancer.x + note.ox * head + hgt * Math.sin(tilt) + jx, dancer.y + note.oy * head - lift + jy);
            g.rotation = note.rot + tilt + Math.sin(t * 15 + note.th * 20) * 0.22 * shake;
            g.scale.set(1, 1);
            if (g.parent !== air) air.addChild(g);
            continue;
          }
          const k = Math.min(age, 1);
          const x0 = dancer.x + note.ox * head;
          const y0 = dancer.y + note.oy * head - lift;
          const lx = dancer.x + note.lx * head;
          const ly = dancer.y + note.ly * head;
          g.position.set(x0 + (lx - x0) * k, y0 + (ly - y0) * k * k - 4 * k * (1 - k) * head * 0.7);
          g.rotation = note.rot + note.spin * k;
          g.scale.set(1, 1 - 0.45 * k);
          const home = k >= 1 ? litter : air;
          if (g.parent !== home) home.addChild(g);
        }
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
