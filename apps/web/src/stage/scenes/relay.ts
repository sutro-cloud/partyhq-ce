import { Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, MIN_TAG_HEAD_PX, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { TAU, celebratePose, clamp01, frac, idlePose, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const LANE = '#86d964';
const LANE_ALT = '#74cc55';
const COLS = 3;
/** Share of a trip spent running out, dropping the item, running back and tagging. */
const OUT = 0.42;
const DROP = 0.52;
const BACK = 0.9;

const ease = (n: number): number => n * n * (3 - 2 * n);

function drawBall(color: string): Graphics {
  return new Graphics().circle(0, 0, 10).fill(color).stroke({ color: INK, width: 3 }).circle(-3.5, -3.5, 3).fill({ color: CREAM, alpha: 0.9 });
}

export const relay: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(19);
  const root = new Container();
  const ground = new Graphics();
  const jars = new Graphics();
  const badges = new Container();
  const runnerLayer = new Container();
  runnerLayer.sortableChildren = true;
  const itemLayer = new Container();
  root.addChild(ground, badges, jars, runnerLayer, itemLayer);
  stage.addChild(root);

  const lanes = teams.map((team) => {
    const badge = new Text({ text: team.emoji, style: { fontFamily: 'sans-serif', fontSize: 64 }, resolution: 2 });
    badge.anchor.set(0.5);
    badges.addChild(badge);
    const members = team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      runnerLayer.addChild(figure.view);
      return { figure, phase: random() };
    });
    // Teams that run one trip every `pace` of the game, so lanes sit at different points of the relay.
    const trips = Math.min(12, Math.max(4, members.length * 2));
    const color = lighten(team.color, 0.2);
    const carried = drawBall(color);
    const stacked = Array.from({ length: trips }, () => drawBall(color));
    itemLayer.addChild(carried, ...stacked);
    return { team, badge, members, trips, pace: 0.82 + random() * 0.18, carried, stacked };
  });

  let t = 0;
  let size = '';
  let geo = { top: 0, laneH: 0, headPx: 40, homes: [] as number[], dropX: 0, slots: [] as { x: number; y: number }[], ballPx: 10, tags: false };

  function layout(w: number, h: number): void {
    const top = h * 0.1;
    const laneH = (h - top) / lanes.length;
    const biggest = Math.max(1, ...lanes.map((lane) => lane.members.length));
    const room = (w * 0.3) / biggest;
    // Runners may stand a little taller than their lane, heads over the lane behind, to be bigger on the TV.
    const tagHead = laneH / (BODY_HEIGHT * 0.85 + TAG_HEIGHT + 0.1);
    const tags = tagHead >= MIN_TAG_HEAD_PX && room >= tagHead * 0.85;
    const headPx = Math.min(tags ? tagHead : laneH / (BODY_HEIGHT * 0.85 + 0.1), w * 0.085, 170);
    const spacing = Math.min(headPx * (tags ? 0.9 : 0.7), room);
    const gutter = Math.max(headPx * 0.9, w * 0.035);
    const front = gutter + headPx * 0.7 + (biggest - 1) * spacing;
    const homes = Array.from({ length: biggest }, (_, k) => front - k * spacing);
    const jarW = headPx * 1.0;
    const jarH = headPx * 1.3;
    const jarX = w - jarW * 0.8;
    const dropX = jarX - headPx * 0.9;
    const ballPx = (jarW * 0.84) / (COLS * 2 + 0.6);
    geo = { top, laneH, headPx, homes, dropX, slots: [], ballPx, tags };

    ground.clear();
    jars.clear();
    const slots: { x: number; y: number }[] = [];
    lanes.forEach((lane, i) => {
      const y = top + i * laneH;
      ground.rect(0, y, w, laneH).fill(i % 2 === 0 ? LANE : LANE_ALT);
      ground.rect(0, y, gutter, laneH).fill(lane.team.color);
      ground.rect(front + headPx * 0.55, y, 4, laneH).fill({ color: CREAM, alpha: 0.9 });
      lane.badge.position.set(gutter / 2, y + laneH / 2);
      lane.badge.scale.set(Math.min(gutter * 0.62, laneH * 0.6) / 64);

      const floor = y + laneH - laneH * 0.06 - (tags ? headPx * TAG_HEIGHT : 0);
      jars.roundRect(jarX - jarW / 2, floor - jarH, jarW, jarH, jarW * 0.16).fill({ color: lighten(lane.team.color, 0.8), alpha: 0.55 });
      lane.stacked.forEach((ball, n) => {
        const row = Math.floor(n / COLS);
        const col = n % COLS;
        const x = jarX + (col - (COLS - 1) / 2) * ballPx * 2.05 + (row % 2) * ballPx * 0.3;
        slots[i * 16 + n] = { x, y: floor - ballPx * 1.3 - row * ballPx * 1.85 };
        ball.scale.set(ballPx / 10);
      });
      jars.roundRect(jarX - jarW / 2, floor - jarH, jarW, jarH, jarW * 0.16).stroke({ color: INK, width: 4 });
      jars
        .roundRect(jarX - jarW * 0.58, floor - jarH - 5, jarW * 1.16, 10, 5)
        .fill(darken(lane.team.color, 0.1))
        .stroke({ color: INK, width: 3.5 });
      lane.carried.scale.set(ballPx / 10);
    });
    geo.slots = slots;
    ground.rect(gutter - 2, top, 4, h - top).fill(INK);
    ground.rect(0, top - 2, w, 5).fill(INK);

    for (const lane of lanes) for (const member of lane.members) member.figure.setHeadSize(headPx, tags ? 'below' : 'hidden');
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
      const { top, laneH, headPx, homes, dropX, slots, ballPx, tags } = geo;
      const unit = headPx / 100;

      lanes.forEach((lane, i) => {
        const feetY = top + (i + 1) * laneH - laneH * 0.06 - (tags ? headPx * TAG_HEIGHT : 0);
        const count = lane.members.length;
        const celebrating = clock.stage === 'timeup';
        const trip = celebrating ? lane.trips : clamp01(progress * lane.pace) * lane.trips;
        const j = Math.min(Math.floor(trip), lane.trips - 1);
        const u = celebrating ? 1 : trip - j;
        const runner = j % count;
        const next = (j + 1) % count;
        const finished = celebrating || trip >= lane.trips;
        const done = finished ? lane.trips : j + (u >= DROP ? 1 : 0);
        const racing = clock.stage === 'running' || clock.stage === 'paused';

        let ballX = 0;
        let ballY = 0;
        let held = false;
        lane.members.forEach((member, k) => {
          const { figure, phase } = member;
          const home = homes[k]!;
          const view = figure.view;
          if (!racing || finished || k !== runner) {
            view.position.set(home, feetY);
            view.zIndex = feetY;
            if (finished) figure.pose(celebratePose(t, phase + k * 0.3));
            else if (racing && k === next && u > BACK) figure.pose({ armR: 2.7, armL: 0.4, lean: 0.1, bob: 2 });
            else figure.pose(racing ? { ...idlePose(t, phase), armL: 2.2 + Math.sin(t * 9 + phase * TAU) * 0.5, armR: 0.3 } : idlePose(t, phase));
            return;
          }
          const out = u < OUT;
          const along = out ? ease(u / OUT) : u < DROP ? 1 : 1 - ease((u - DROP) / (BACK - DROP));
          const x = home + (dropX - home) * clamp01(along);
          const moving = (out && u > 0.02) || (u > DROP && u < BACK);
          const step = Math.sin(t * 14 + phase * TAU);
          view.position.set(x, feetY + laneH * 0.05);
          view.zIndex = feetY + 1;
          figure.pose({
            stride: moving ? step * 0.75 : 0,
            armL: moving ? 0.7 - step * 0.6 : 0.5,
            armR: out && u < DROP ? 2.3 : u >= BACK ? 2.7 : 0.7 + step * 0.6,
            lift: moving ? Math.abs(step) * 7 : 0,
            bob: moving ? Math.abs(Math.cos(t * 14)) * 4 : 0,
            lean: out ? 0.14 : u < DROP ? 0 : -0.14,
          });
          held = u < DROP - 0.04;
          ballX = x + headPx * 0.5;
          ballY = feetY - headPx * 1.15 - Math.abs(step) * 7 * unit;
        });

        lane.carried.visible = !finished && (held || !racing);
        if (lane.carried.visible) {
          const rest = homes[0]! + headPx * 0.5;
          lane.carried.position.set(racing ? ballX : rest, racing ? ballY : feetY - headPx * 1.15);
          if (racing && u >= OUT - 0.04) {
            const slot = slots[i * 16 + j]!;
            const a = ease(clamp01((u - (OUT - 0.04)) / (DROP - OUT + 0.04)));
            lane.carried.position.set(ballX + (slot.x - ballX) * a, ballY + (slot.y - ballY) * a - Math.sin(a * Math.PI) * headPx * 0.4);
          }
        }
        lane.stacked.forEach((ball, n) => {
          ball.visible = n < done;
          if (ball.visible) ball.position.copyFrom(slots[i * 16 + n]!);
        });
      });
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
