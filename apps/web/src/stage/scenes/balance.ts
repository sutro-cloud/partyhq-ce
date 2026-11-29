import { Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, MIN_TAG_HEAD_PX, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { TAU, celebratePose, clamp01, idlePose, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const WALL = '#8fd6ee';
const FLOOR = ['#f2c27b', '#e9b469'] as const;
const CUPS = 5;
/** Where a holder's inner hand sits in rig units: the shoulder plus the arm's reach. */
const SHOULDER = { x: 28, y: -60 };
const REACH = 34;
const FALL_AT = 0.78;

type Point = { x: number; y: number };
type LaneGeo = { feetY: number; xA: number; xB: number; cupX: number[]; cupW: number; cupH: number; ball: number; post: Point | null };

export const balance: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(23);
  const root = new Container();
  const ground = new Graphics();
  const labels = new Container();
  const cupLayer = new Graphics();
  const fills = new Graphics();
  const cupBalls = new Container();
  const figures = new Container();
  const strings = new Graphics();
  const rollers = new Container();
  root.addChild(ground, labels, cupLayer, fills, cupBalls, figures, strings, rollers);
  stage.addChild(root);

  const drawBall = () =>
    new Graphics()
      .circle(0, 0, 10)
      .fill('#ffffff')
      .circle(3, 3.5, 6.5)
      .fill('#d3dde6')
      .circle(0, 0, 10)
      .stroke({ color: INK, width: 3 })
      .ellipse(-3.6, -4, 3, 2)
      .fill('#ffffff');

  const lanes = teams.map((team) => {
    const badge = new Text({ text: team.emoji, style: { fontFamily: 'sans-serif', fontSize: 64 }, resolution: 2 });
    badge.anchor.set(0.5);
    labels.addChild(badge);
    const members = team.characters.map((character, i) => {
      const figure = createBobblehead(character, team);
      figures.addChild(figure.view);
      return { figure, phase: random(), side: i % 2 === 0 ? -1 : 1, ring: Math.floor((i - 2) / 2) };
    });
    const ball = drawBall();
    rollers.addChild(ball);
    const balls = Array.from({ length: CUPS }, () => cupBalls.addChild(drawBall()));
    // Teams stay at slightly different points so the screen reads as a race, but never past the true progress.
    const lane = {
      team,
      badge,
      members,
      ball,
      balls,
      pace: 0.84 + random() * 0.16,
      wobble: random() * TAU,
      wobble2: random() * TAU,
      slipAt: [0.15 + random() * 0.2, 0.45 + random() * 0.2],
      slipDepth: 0.16 + random() * 0.14,
    };
    return lane;
  });

  let t = 0;
  let size = '';
  let headPx = 40;
  let tagged = true;
  let geo: LaneGeo[] = [];

  function layout(w: number, h: number): void {
    const top = h * 0.2;
    const laneH = (h - top) / lanes.length;
    const withTags = laneH / (BODY_HEIGHT + TAG_HEIGHT + 0.3);
    tagged = withTags >= MIN_TAG_HEAD_PX;
    const extras = Math.max(0, ...lanes.map((lane) => Math.ceil((lane.members.length - 2) / 2)));
    const fitW = w / (4.9 + 2.3 * extras + 1.4);
    headPx = Math.min(tagged ? withTags : laneH / (BODY_HEIGHT + 0.3), fitW, 140);
    const span = Math.min(headPx * 9, Math.max(headPx * 4.9, w - (2.3 * extras + 1.4) * headPx));
    const contentH = (BODY_HEIGHT + (tagged ? TAG_HEIGHT : 0)) * headPx;
    const tune = 0.62 * headPx;

    ground.clear().rect(0, 0, w, h).fill(WALL);
    cupLayer.clear();
    geo = lanes.map((lane, i) => {
      const y0 = top + i * laneH;
      ground.rect(0, y0, w, laneH).fill(FLOOR[i % 2] ?? WALL);
      const feetY = y0 + (laneH - contentH) / 2 + BODY_HEIGHT * headPx;
      const xA = w / 2 - span / 2;
      const xB = w / 2 + span / 2;
      const length = span - 2 * tune;
      const regionStart = xA + tune + length * 0.3;
      const pitch = (xB - tune - length * 0.08 - regionStart) / CUPS;
      const cupW = Math.min(pitch * 0.88, headPx * 0.7);
      const cupH = cupW * 1.05;
      const cupX = Array.from({ length: CUPS }, (_, k) => regionStart + (k + 0.5) * pitch);
      const dark = darken(lane.team.color, 0.2);
      for (const x of cupX) {
        cupLayer
          .poly([x - cupW / 2, feetY - cupH, x + cupW / 2, feetY - cupH, x + cupW * 0.36, feetY, x - cupW * 0.36, feetY])
          .fill(lane.team.color)
          .stroke({ color: INK, width: 4, join: 'round' })
          .ellipse(x, feetY - cupH, cupW / 2, cupW * 0.12)
          .fill(dark)
          .stroke({ color: INK, width: 3 });
      }
      const post = lane.members.length < 2 ? { x: xB - tune, y: feetY + ((SHOULDER.y + REACH * Math.cos(1.7)) * headPx) / 100 } : null;
      if (post) {
        const pw = headPx * 0.1;
        cupLayer
          .roundRect(post.x - pw / 2, post.y, pw, feetY - post.y, pw / 2)
          .fill('#a8603a')
          .stroke({ color: INK, width: 4 });
        cupLayer
          .circle(post.x, post.y, pw * 0.9)
          .fill(lighten(lane.team.color, 0.3))
          .stroke({ color: INK, width: 3.5 });
      }
      const ball = cupW * 0.3;
      lane.ball.scale.set(ball / 10);
      for (const b of lane.balls) b.scale.set(ball / 10);
      const room = (w - span) / 2 - Math.ceil(Math.max(0, lane.members.length - 2) / 2) * 1.15 * headPx;
      lane.badge.visible = room > headPx * 1.4;
      lane.badge.position.set(headPx * 0.7, y0 + laneH / 2);
      lane.badge.scale.set(Math.min(headPx * 0.9, laneH * 0.6) / 64);
      lane.members.forEach((m) => m.figure.setHeadSize(headPx, tagged ? 'below' : 'hidden'));
      return { feetY, xA, xB, cupX, cupW, cupH, ball, post };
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
      const phase = clock.stage;
      const done = phase === 'timeup';
      const amp = phase === 'countdown' ? 0.15 : 1;
      const envelope = Math.sin(progress * Math.PI) ** 0.7;
      const s = headPx / 100;
      strings.clear();
      fills.clear();

      lanes.forEach((lane, i) => {
        const g = geo[i];
        if (!g) return;
        const jockey = Math.sin(t * 0.7 + lane.wobble) * 0.03 * envelope;
        const teamP = done ? 1 : phase === 'countdown' ? 0 : clamp01(progress * lane.pace + jockey);
        const total = teamP * CUPS;
        const cup = Math.min(CUPS - 1, Math.floor(total));
        const f = total - cup;
        const filled = total >= CUPS ? CUPS : cup;
        let slip = 0;
        for (const c of lane.slipAt) slip += lane.slipDepth * Math.sin(Math.PI * clamp01((f - c) / 0.12));
        const wob = ((Math.sin(t * 2.3 + lane.wobble) + 0.6 * Math.sin(t * 4.1 + lane.wobble2)) / 1.6) * amp;
        const tension = Math.min(1, Math.abs(wob) * 0.6 + slip * 2.5);
        const lean = [0.08 + wob * 0.1, -0.08 + wob * 0.1] as const;
        const raise = [1.7 + wob * 0.35, 1.7 - wob * 0.35] as const;
        const hands: Point[] = [];

        lane.members.forEach((m, k) => {
          const view = m.figure.view;
          if (k < 2) {
            const dir = k === 0 ? 1 : -1;
            view.position.set(k === 0 ? g.xA : g.xB, g.feetY);
            if (done) return m.figure.pose(celebratePose(t, m.phase));

            m.figure.pose({
              ...(k === 0 ? { armR: raise[0], armL: 0.5 } : { armL: raise[1], armR: 0.5 }),
              lean: lean[k === 0 ? 0 : 1],
              tilt: -lean[k === 0 ? 0 : 1] * (1 + tension),
              squash: 1 - tension * 0.03,
              bob: 2 + tension * 3,
            });
            const r = raise[k === 0 ? 0 : 1];
            const l = lean[k === 0 ? 0 : 1];
            const lx = dir * (SHOULDER.x + REACH * Math.sin(r));
            const ly = SHOULDER.y + REACH * Math.cos(r);
            const c = Math.cos(l);
            const sn = Math.sin(l);
            hands[k] = { x: view.x + (lx * c - ly * sn) * s, y: view.y + (lx * sn + ly * c) * s };
          } else {
            view.position.set((m.side < 0 ? g.xA : g.xB) + m.side * (m.ring + 1) * 1.15 * headPx, g.feetY);
            const cheer = Math.sin(t * 6 + m.phase * TAU);
            if (done) m.figure.pose(celebratePose(t, m.phase));
            else if (phase === 'countdown') m.figure.pose(idlePose(t, m.phase));
            else
              m.figure.pose({
                armL: 2.3 + cheer * 0.5,
                armR: 2.3 - cheer * 0.5,
                lean: wob * 0.05 * m.side,
                bob: 2 + tension * 4,
                lift: Math.max(0, cheer) * tension * 8,
              });
          }
        });
        if (lane.members.length < 2 && g.post && !done) hands[1] = g.post;

        const rolling = !done && filled < CUPS && hands.length === 2;
        const rest = g.feetY - g.cupH - g.ball * 0.6;
        lane.ball.visible = rolling;
        lane.balls.forEach((b, k) => {
          const x = g.cupX[k] ?? 0;
          b.visible = k < filled;
          b.position.set(x, rest);
          if (k >= filled) return;
          fills
            .poly([x - g.cupW / 2, g.feetY - g.cupH, x + g.cupW / 2, g.feetY - g.cupH, x + g.cupW * 0.36, g.feetY, x - g.cupW * 0.36, g.feetY])
            .fill(lighten(lane.team.color, 0.55))
            .stroke({ color: INK, width: 4, join: 'round' })
            .ellipse(x, g.feetY - g.cupH, g.cupW / 2, g.cupW * 0.12)
            .fill(lighten(lane.team.color, 0.25))
            .stroke({ color: INK, width: 3 });
          const twinkle = done ? 0.6 + 0.4 * Math.sin(t * 5 + k * 1.7) : k === cup - 1 ? Math.sin(Math.PI * clamp01(f / 0.25)) : 0;
          if (twinkle <= 0) return;
          const R = g.ball * 1.7 * twinkle;
          const star = Array.from({ length: 8 }, (_, n) => [
            x + Math.cos((n * Math.PI) / 4) * (n % 2 ? R * 0.35 : R),
            rest - g.ball * 1.8 + Math.sin((n * Math.PI) / 4) * (n % 2 ? R * 0.35 : R),
          ]).flat();
          fills.poly(star).fill('#ffd23f').stroke({ color: INK, width: 2, join: 'round' });
        });
        if (done || hands.length < 2) return;
        const [a, b] = hands;
        if (!a || !b) return;
        const sag = headPx * (0.18 - 0.12 * tension);
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2 + sag * 2;
        const sw = Math.max(2, headPx * 0.04);
        for (const [color, width] of [
          [INK, sw + 3],
          [CREAM, sw],
        ] as const) {
          strings.moveTo(a.x, a.y).quadraticCurveTo(cx, cy, b.x, b.y).stroke({ color, width, cap: 'round' });
        }
        if (!rolling) return;

        const uStart = 0.06;
        const uCup = clamp01(((g.cupX[cup] ?? a.x) - a.x) / (b.x - a.x));
        const u = uStart + (uCup - uStart) * clamp01(f / FALL_AT - slip);
        const along = (p: number, q: number, r: number) => (1 - u) ** 2 * p + 2 * u * (1 - u) * q + u * u * r;
        const fall = clamp01((f - FALL_AT) / (1 - FALL_AT)) ** 2;
        const hop = Math.abs(Math.sin(t * 9 + lane.wobble)) * tension * headPx * 0.025;
        const onString = along(a.y, cy, b.y) - g.ball - sw - hop;
        lane.ball.position.set(along(a.x, cx, b.x), onString + (rest - onString) * fall);
        lane.ball.rotation = u * 12;
        lane.ball.scale.set((g.ball / 10) * Math.min(1, f / 0.05 + 0.2));
      });
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
