import { Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, MIN_TAG_HEAD_PX, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { TAU, celebratePose, clamp01, idlePose, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const TRACK = '#e2713a';
const TRACK_ALT = '#d9622f';
const GRASS = '#6fcf4f';

export const race: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(7);
  const root = new Container();
  const ground = new Graphics();
  const dashes = new Graphics();
  const lines = new Graphics();
  const labels = new Container();
  const runnerLayer = new Container();
  root.addChild(ground, dashes, lines, labels, runnerLayer);
  stage.addChild(root);

  const lanes = teams.map((team) => {
    const badge = new Text({ text: team.emoji, style: { fontFamily: 'sans-serif', fontSize: 64 }, resolution: 2 });
    badge.anchor.set(0.5);
    labels.addChild(badge);
    const members = team.characters.map((character, i) => {
      const figure = createBobblehead(character, team);
      // Odd members form the back row of the pack.
      return { figure, phase: random(), row: i % 2 === 1 ? 0 : 1 };
    });
    // Back row first so the nearer runners overlap the farther ones.
    for (const member of [...members].sort((a, b) => a.row - b.row)) runnerLayer.addChild(member.figure.view);
    return { team, badge, members, surge: random() * TAU, tempo: 0.5 + random() * 0.5 };
  });

  let t = 0;
  let size = '';
  let geo = { top: 0, laneH: 0, startX: 0, finishX: 0, headPx: 40, spacing: 30, dashPeriod: 80, tagged: false };

  function layout(w: number, h: number): void {
    const top = h * 0.25;
    const bottom = h;
    const laneH = (bottom - top) / lanes.length;
    // Tags sit below the front row and above the back row, so a tight pack never stacks two labels.
    const withTags = laneH / (BODY_HEIGHT + TAG_HEIGHT * 2 + 0.16);
    const showTag = withTags >= MIN_TAG_HEAD_PX;
    const headPx = Math.min(showTag ? withTags : laneH / (BODY_HEIGHT + 0.12), w * 0.085, 150);
    const biggest = Math.max(1, ...lanes.map((lane) => lane.members.length));
    const gutter = Math.max(headPx * 0.9, w * 0.035);
    const spacing = Math.min(headPx * 0.82, (w * 0.34) / biggest);
    const startX = gutter + headPx * 0.7 + (biggest - 1) * spacing + headPx * 0.4;
    const finishW = Math.max(18, Math.min(w * 0.03, 54));
    const finishX = w - finishW * 1.6 - headPx * 0.5;
    geo = { top, laneH, startX, finishX, headPx, spacing, dashPeriod: Math.max(60, w * 0.07), tagged: showTag };

    ground.clear();
    for (let i = 0; i < 5; i++) {
      ground
        .ellipse((w / 4) * i, top + h * 0.02, w * 0.19, h * (i % 2 === 0 ? 0.085 : 0.06))
        .fill(GRASS)
        .stroke({ color: INK, width: 4 });
    }
    lanes.forEach((lane, i) => {
      ground.rect(0, top + i * laneH, w, laneH).fill(i % 2 === 0 ? TRACK : TRACK_ALT);
      ground.rect(0, top + i * laneH, gutter, laneH).fill(lane.team.color);
      lane.badge.position.set(gutter / 2, top + (i + 0.5) * laneH);
      lane.badge.scale.set(Math.min(gutter * 0.62, laneH * 0.6) / 64);
    });
    ground.rect(gutter - 2, top, 4, bottom - top).fill(INK);
    ground.rect(0, top - 2, w, 5).fill(INK);

    dashes.clear();
    const dashW = geo.dashPeriod * 0.45;
    for (let i = 1; i < lanes.length; i++) {
      for (let x = 0; x < w + geo.dashPeriod; x += geo.dashPeriod) {
        dashes.roundRect(x, top + i * laneH - 3, dashW, 6, 3).fill({ color: CREAM, alpha: 0.85 });
      }
    }

    lines.clear();
    lines.rect(startX + headPx * 0.55, top, Math.max(4, finishW * 0.22), bottom - top).fill(CREAM);
    const cell = finishW / 2;
    const lineX = finishX + headPx * 0.5;
    for (let row = 0; row * cell < bottom - top; row++) {
      for (let col = 0; col < 2; col++) {
        lines.rect(lineX + col * cell, top + row * cell, cell, cell).fill((row + col) % 2 === 0 ? INK : lighten(CREAM, 0.6));
      }
    }
    lines.rect(lineX - 2, top, 3, bottom - top).fill(INK);
    lines.rect(lineX + finishW - 1, top, 3, bottom - top).fill(INK);

    for (const lane of lanes) {
      for (const member of lane.members) member.figure.setHeadSize(headPx, !showTag ? 'hidden' : member.row === 0 ? 'above' : 'below');
    }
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
      const running = clock.stage === 'running';
      const { top, laneH, startX, finishX, headPx, spacing, dashPeriod, tagged } = geo;
      const span = finishX - startX;
      // Packs trade the lead mid-race but the envelope closes at both ends, so nobody "wins" on screen.
      const envelope = Math.sin(progress * Math.PI) ** 0.7;

      dashes.x = running || clock.stage === 'paused' ? -((t * span * 0.35) % dashPeriod) : 0;

      lanes.forEach((lane, i) => {
        const jockey = (Math.sin(t * lane.tempo + lane.surge) + 0.5 * Math.sin(t * lane.tempo * 2.3 + lane.surge * 2)) * 0.045 * envelope;
        const lead = startX + span * clamp01(progress + jockey);
        const feetY = top + (i + 1) * laneH - laneH * 0.07 - (tagged ? headPx * TAG_HEIGHT : 0);
        lane.members.forEach((member, k) => {
          const { figure, phase, row } = member;
          const view = figure.view;
          const cycle = t * 13 + phase * TAU;
          const depth = row === 0 ? -headPx * 0.1 : 0;
          if (clock.stage === 'timeup') {
            view.position.set(finishX - k * spacing * 0.9 + headPx * 0.3, feetY + depth);
            figure.pose(celebratePose(t, phase + k * 0.3));
          } else if (clock.stage === 'countdown') {
            view.position.set(startX - k * spacing, feetY + depth);
            const ready = clock.untilGoMs < 1000;
            figure.pose(ready ? { squash: 0.9, lean: 0.2, armL: 0.9, armR: 0.3, bob: 1 } : idlePose(t, phase));
          } else {
            const wiggle = Math.sin(t * 3.1 + phase * TAU) * headPx * 0.14 * envelope;
            view.position.set(lead - k * spacing + wiggle, feetY + depth);
            const step = Math.sin(cycle);
            figure.pose({
              stride: step * 0.75,
              armL: 0.7 + step * 0.6,
              armR: 0.7 - step * 0.6,
              lift: Math.abs(step) * 7,
              bob: Math.abs(Math.cos(cycle)) * 4,
              lean: 0.14,
            });
          }
        });
      });
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
