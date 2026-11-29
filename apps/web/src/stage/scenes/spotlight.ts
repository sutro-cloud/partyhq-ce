import { Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, darken, lighten } from '../../lib/color.ts';
import { BODY_HEIGHT, MIN_TAG_HEAD_PX, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, TAU, celebratePose, clamp01, frac, idlePose, jumpPose, packTeams, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const WALL = '#3b2063';
const CARPET = '#5a2347';
const WOOD = '#c98a4b';
const CURTAIN = '#c8283c';
/** The performer changes this many times over a run, so every member gets a turn only on a long run. */
const TURNS = 4;
const SIGNS = ['👎', '👍', '?', '!'];
const hash = (n: number): number => frac(Math.sin(n * 12.9898) * 43758.5453);

function createCard(color: string) {
  const view = new Container();
  const glow = new Graphics().circle(0, 0, 86).fill({ color: '#ffe27a', alpha: 0.35 });
  const face = new Container();
  const board = new Graphics().roundRect(-48, -62, 96, 124, 16).fill(CREAM).stroke({ color: INK, width: 5 });
  board.roundRect(-38, -52, 76, 104, 10).stroke({ color: color, width: 5 });
  const question = new Text({
    text: '?',
    style: { fontFamily: 'Lilita One', fontSize: 96, fill: '#7b4bd6', stroke: { color: INK, width: 6, join: 'round' } },
    resolution: 2,
  });
  question.anchor.set(0.5);
  const star = new Graphics().star(0, 0, 5, 40, 18).fill('#ffc93c').stroke({ color: INK, width: 5, join: 'round' });
  star.visible = false;
  face.addChild(board, question, star);
  view.addChild(glow, face);
  return {
    view,
    update(t: number, flip: number) {
      glow.alpha = 0.75 + Math.sin(t * 3) * 0.25;
      glow.scale.set(1 + flip * 0.5);
      face.scale.x = Math.abs(Math.cos(flip * Math.PI));
      question.visible = flip < 0.5;
      star.visible = flip >= 0.5;
      face.rotation = Math.sin(t * 1.6) * 0.06;
    },
  };
}

function createSign() {
  const view = new Container();
  const board = new Graphics().rect(-3, 0, 6, 62).fill('#8a5a2b').stroke({ color: INK, width: 3 });
  board.roundRect(-26, -22, 52, 44, 8).fill(CREAM).stroke({ color: INK, width: 4 });
  const label = new Text({ text: '?', style: { fontFamily: 'Lilita One', fontSize: 34, fill: INK }, resolution: 2 });
  label.anchor.set(0.5);
  label.y = 0;
  view.addChild(board, label);
  view.visible = false;
  return { view, label };
}

export const spotlight: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(61);
  const root = new Container();
  const set = new Graphics();
  const beams = new Graphics();
  const cards = new Container();
  const actors = new Container();
  const signs = new Container();
  const drapes = new Graphics();
  root.addChild(set, beams, cards, actors, signs, drapes);
  stage.addChild(root);

  const crews = teams.map((team) => {
    const card = createCard(team.color);
    cards.addChild(card.view);
    const members = team.characters.map((character, k) => {
      const figure = createBobblehead(character, team);
      const sign = createSign();
      actors.addChild(figure.view);
      signs.addChild(sign.view);
      return { figure, sign, k, phase: random(), period: 1.5 + random() * 1.3, side: k % 2 === 0 ? -1 : 1, performer: null as boolean | null };
    });
    return { card, members, slots: [] as { x: number; y: number }[], stageX: 0, stageY: 0, perf: 0 };
  });

  let t = 0;
  let upT = 0;
  let size = '';
  let headPx = 40;
  let perfPx = 40;

  function layout(w: number, h: number): void {
    const lip = h * 0.52;
    const packing = packTeams(
      teams.map((team) => Math.max(0, team.characters.length - 1)),
      { x: w * 0.02, y: lip + h * 0.01, w: w * 0.96, h: h * 0.98 - lip },
      { topRoom: BODY_HEIGHT, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.12, maxHeadPx: Math.min(120, h * 0.17), singleRow: true },
    );
    headPx = packing.headPx;
    const feetY = lip - h * 0.045;
    const zoneW = w / teams.length;
    perfPx = Math.max(12, Math.min((feetY - h * 0.07) / 2.7, zoneW * 0.36));
    const curtainW = Math.max(18, w * 0.07);

    set.clear();
    set.rect(0, 0, w, lip).fill(WALL);
    for (let x = 0, i = 0; x < w; x += w / 14, i++) if (i % 2 === 0) set.rect(x, 0, w / 14, lip).fill({ color: lighten(WALL, 0.12), alpha: 0.5 });
    const floorTop = feetY - perfPx * 0.3;
    set.rect(0, floorTop, w, lip - floorTop).fill(WOOD);
    for (let k = 1; k < 6; k++) set.rect(0, floorTop + ((lip - floorTop) * k) / 6, w, 2).fill({ color: darken(WOOD, 0.4), alpha: 0.6 });
    set.rect(0, floorTop - 2, w, 4).fill(INK);
    set.rect(0, lip, w, h - lip).fill(CARPET);
    set.rect(0, lip - 3, w, 8).fill(INK);

    beams.clear();
    crews.forEach((crew, i) => {
      crew.stageX = zoneW * (i + 0.5);
      crew.stageY = feetY;
      beams
        .poly([crew.stageX - perfPx * 0.25, 0, crew.stageX + perfPx * 0.25, 0, crew.stageX + perfPx * 1.7, feetY, crew.stageX - perfPx * 1.7, feetY])
        .fill({ color: '#fff2b0', alpha: 0.2 });
      beams.ellipse(crew.stageX, feetY, perfPx * 1.7, perfPx * 0.3).fill({ color: '#fff2b0', alpha: 0.4 });
      const zone = packing.zones[i]!;
      crew.slots = zone.slots;
      crew.card.view.scale.set(perfPx / 150);
    });

    drapes.clear();
    for (const dir of [-1, 1]) {
      const edge = dir < 0 ? 0 : w;
      const inner = edge - dir * curtainW;
      drapes.poly([edge, 0, inner, 0, inner, lip * 0.8, edge, lip]).fill(CURTAIN);
      drapes.poly([inner, lip * 0.8, inner - dir * curtainW * 0.3, lip * 0.45, inner, lip * 0.1]).fill(darken(CURTAIN, 0.2));
      for (let k = 1; k < 4; k++) {
        const x = edge - dir * ((curtainW * k) / 4);
        drapes
          .moveTo(x, 0)
          .lineTo(x, lip - (lip * 0.2 * k) / 4)
          .stroke({ color: darken(CURTAIN, 0.35), width: 3 });
      }
      drapes.poly([edge, 0, inner, 0, inner, lip * 0.8, edge, lip]).stroke({ color: INK, width: 4, join: 'round' });
    }
    drapes
      .rect(0, 0, w, Math.max(10, h * 0.05))
      .fill(darken(CURTAIN, 0.15))
      .stroke({ color: INK, width: 4 });
  }

  return {
    update({ width, height, dt }) {
      const key = `${width}x${height}`;
      if (key !== size) {
        size = key;
        layout(width, height);
        for (const crew of crews) for (const member of crew.members) member.performer = null;
      }
      const clock = getClock();
      const progress = progressOf(clock);
      if (clock.stage !== 'paused') t += dt;
      const timeup = clock.stage === 'timeup';
      const countdown = clock.stage === 'countdown';
      upT = timeup ? upT + dt : 0;
      const unit = headPx / 100;

      for (const crew of crews) {
        crew.perf = timeup || countdown ? crew.perf : Math.min(TURNS - 1, Math.floor(progress * TURNS)) % crew.members.length;
        crew.card.view.position.set(crew.stageX, crew.stageY - perfPx * (BODY_HEIGHT + 0.1) - perfPx * 0.45);
        crew.card.update(t, timeup ? clamp01(upT / 0.7) : 0);

        for (const member of crew.members) {
          const { figure, sign, phase, period, side, k } = member;
          const isPerformer = k === crew.perf || crew.members.length === 1;
          if (member.performer !== isPerformer) {
            member.performer = isPerformer;
            figure.setHeadSize(isPerformer ? perfPx : headPx, (isPerformer ? perfPx : headPx) >= MIN_TAG_HEAD_PX ? 'below' : 'hidden');
          }
          const here = isPerformer ? { x: crew.stageX, y: crew.stageY } : (crew.slots[k - (k > crew.perf ? 1 : 0)] ?? { x: crew.stageX, y: crew.stageY });
          figure.view.position.set(here.x, here.y);

          if (timeup) {
            figure.pose(celebratePose(t, phase));
            sign.view.visible = false;
          } else if (isPerformer) {
            const act = countdown ? 0 : 1;
            figure.pose({
              ...idlePose(t, phase),
              lean: act * Math.sin(t * 1.7 + phase * 6) * 0.22,
              squash: 1 - act * 0.14 * Math.max(0, Math.sin(t * 1.3 + phase * 4)),
              armL: countdown ? 0.25 : 1.5 + Math.sin(t * 3.1 + phase * TAU) * 1.2,
              armR: countdown ? 0.25 : 1.5 + Math.sin(t * 2.4 + 1 + phase * TAU) * 1.2,
              tilt: Math.sin(t * 2.2 + phase * 5) * 0.1 * act,
            });
            sign.view.visible = false;
          } else if (countdown) {
            figure.pose(idlePose(t, phase));
            sign.view.visible = false;
          } else {
            const cycle = t / period + phase;
            const u = frac(cycle);
            const roll = hash(Math.floor(cycle) + k * 7.7 + phase * 100);
            const cheering = roll < 0.2 + 0.4 * progress;
            if (cheering) {
              const pose = jumpPose(u, 28);
              figure.pose({ ...pose, armL: 2.6, armR: 2.6 });
              sign.view.visible = false;
            } else {
              const kind = Math.min(3, Math.floor(((roll - 0.2 - 0.4 * progress) / (0.8 - 0.4 * progress)) * 4));
              const hold = side < 0 ? { armL: 2.3, armR: 0.25 } : { armL: 0.25, armR: 2.3 };
              figure.pose({ ...idlePose(t, phase), ...hold, tilt: kind === 0 ? Math.sin(t * 9 + phase * TAU) * 0.12 : Math.sin(t * 1.5) * 0.06 });
              const shown = u > 0.08 && u < 0.92;
              sign.view.visible = shown;
              const text = SIGNS[kind]!;
              if (sign.label.text !== text) sign.label.text = text;
              sign.view.position.set(here.x + side * 72 * unit, here.y - 150 * unit);
              sign.view.scale.set(unit * 0.95 * Math.min(1, (u - 0.08) / 0.1 + 0.2));
              sign.view.rotation = side * 0.12 + Math.sin(t * 5 + phase * TAU) * 0.08;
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
