import { Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, darken } from '../../lib/color.ts';
import { BODY_HEIGHT, TAG_HEIGHT, createBobblehead } from './bobblehead.ts';
import { ROW_CLEAR, celebratePose, clamp01, frac, idlePose, packTeams, progressOf, seeded } from './kit.ts';
import type { SceneFactory } from './types.ts';

const SKY = '#bfe6ff';
const FLOOR = '#ffd98a';
const NOTE_COLORS = ['#ffe44d', '#ff8fc1', '#7fe0ff', '#9be86a', '#ffb347'];
const NOTES_EACH = 5;
const FLIGHT = 0.1;
const NOTE = 26;

function drawNote(color: string): Graphics {
  return new Graphics()
    .roundRect(-NOTE / 2, -NOTE / 2, NOTE, NOTE, 4)
    .fill(color)
    .stroke({ color: INK, width: 3.5 })
    .rect(-NOTE / 2 + 5, -NOTE / 2 + 7, NOTE - 10, 3)
    .fill({ color: darken(color, 0.25), alpha: 0.6 });
}

function drawGust(): Graphics {
  const gust = new Graphics();
  const streaks = [
    { y: -12, len: 70, curl: 10 },
    { y: 4, len: 90, curl: -8 },
    { y: 20, len: 64, curl: 9 },
  ];
  for (const pass of [{ color: INK, width: 9 }, { color: '#ffffff', width: 4.5 }]) {
    for (const s of streaks) {
      gust.moveTo(8, s.y).bezierCurveTo(s.len * 0.35, s.y + s.curl, s.len * 0.65, s.y - s.curl, s.len, s.y + s.curl * 0.4);
      gust.stroke({ color: pass.color, width: pass.width, cap: 'round' });
    }
    gust.arc(94, 4 - 8, 11, Math.PI * 0.4, Math.PI * 1.9).stroke({ color: pass.color, width: pass.width, cap: 'round' });
  }
  return gust;
}

export const blow: SceneFactory = ({ stage, teams, getClock }) => {
  const random = seeded(58);
  const root = new Container();
  const backdrop = new Graphics();
  const crowd = new Container();
  const effects = new Container();
  const counters = new Container();
  root.addChild(backdrop, crowd, counters, effects);
  stage.addChild(root);

  const squads = teams.map((team) => {
    const label = new Text({ text: '0', style: { fontFamily: 'Fredoka Variable', fontWeight: '700', fontSize: 34, fill: INK }, resolution: 2 });
    label.anchor.set(0.5);
    const pill = new Container();
    pill.addChild(new Graphics(), label);
    counters.addChild(pill);
    const puffers = team.characters.map((character) => {
      const figure = createBobblehead(character, team);
      crowd.addChild(figure.view);
      const gust = drawGust();
      gust.alpha = 0;
      effects.addChild(gust);
      const skill = 0.8 + random() * 0.4;
      const notes = Array.from({ length: NOTES_EACH }, (_, k) => {
        const view = drawNote(NOTE_COLORS[(k + Math.floor(random() * 5)) % NOTE_COLORS.length]!);
        effects.addChild(view);
        return {
          view,
          at: skill * (0.08 + (0.88 * (k + random() * 0.7)) / NOTES_EACH),
          ox: (k - (NOTES_EACH - 1) / 2) * 15 + (random() - 0.5) * 6,
          oy: -136 + Math.abs(k - 2) * 3 + random() * 6,
          spin: (random() - 0.5) * 9,
          rise: 0.6 + random() * 0.9,
          slant: 0.7 + random() * 0.6,
          tilt: (random() - 0.5) * 0.5,
        };
      });
      return { figure, gust, notes, phase: random(), period: 1.35 + random() * 0.4, x: 0, y: 0, dir: 1 };
    });
    return { team, pill, label, puffers, shown: -1 };
  });

  let t = 0;
  let size = '';
  let headPx = 40;

  function layout(w: number, h: number): void {
    backdrop.clear();
    backdrop.rect(0, 0, w, h).fill(SKY);
    for (const [cx, cy, r] of [[0.14, 0.12, 0.06], [0.5, 0.07, 0.05], [0.84, 0.15, 0.065]] as const) {
      const rr = h * r;
      for (const [dx, dy, k] of [[-1.1, 0.3, 0.8], [0, 0, 1.1], [1.2, 0.25, 0.85]] as const) {
        backdrop.circle(w * cx + dx * rr, h * cy + dy * rr, rr * k).fill({ color: 0xffffff, alpha: 0.75 });
      }
    }

    const top = h * 0.05;
    const packing = packTeams(
      teams.map((team) => team.characters.length),
      { x: w * 0.03, y: top, w: w * 0.94, h: h * 0.97 - top },
      { topRoom: BODY_HEIGHT + 1.2, rowPitch: ROW_CLEAR, bottomRoom: TAG_HEIGHT + 0.2, maxHeadPx: Math.min(150, h * 0.17) },
    );
    headPx = packing.headPx;
    const backFeet = Math.min(...packing.zones.flatMap((zone) => zone.slots.map((slot) => slot.y)), h * 0.8);
    backdrop.rect(-10, backFeet - headPx * 0.45, w + 20, h).fill(FLOOR).stroke({ color: INK, width: 4 });
    packing.zones.forEach((zone, i) => {
      const squad = squads[i]!;
      const unit = Math.max(26, headPx * 0.5);
      squad.pill.position.set(zone.x + zone.w / 2, zone.y + unit * 0.55);
      squad.pill.scale.set(unit / 40);
      (squad.pill.children[0] as Graphics)
        .clear()
        .roundRect(-62, -22, 124, 44, 22)
        .fill(CREAM)
        .stroke({ color: squad.team.color, width: 6 })
        .roundRect(-48, -13, 22, 22, 3)
        .fill(NOTE_COLORS[0]!)
        .stroke({ color: INK, width: 3 });
      squad.label.position.set(18, 1);
      zone.slots.forEach((slot, k) => {
        const p = squad.puffers[k]!;
        p.x = slot.x;
        p.y = slot.y;
        p.dir = slot.x < w / 2 ? 1 : -1;
        p.figure.view.position.set(slot.x, slot.y);
        p.figure.setHeadSize(headPx);
        p.gust.scale.set((headPx / 100) * p.dir, headPx / 100);
      });
    });
    squads.forEach((squad) => (squad.shown = -1));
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
      const s = headPx / 100;

      for (const squad of squads) {
        let gone = 0;
        for (const p of squad.puffers) {
          const u = frac(t / p.period + p.phase);
          const inhale = u < 0.5 ? Math.sin((u / 0.5) * Math.PI) : 0;
          const blast = u >= 0.5 && u < 0.8 ? Math.sin(((u - 0.5) / 0.3) * Math.PI) : 0;
          if (clock.stage === 'countdown') p.figure.pose(idlePose(t, p.phase));
          else if (clock.stage === 'timeup') p.figure.pose(celebratePose(t, p.phase));
          else {
            p.figure.pose({
              lean: p.dir * (-0.2 * inhale + 0.24 * blast),
              squash: 1 - 0.12 * inhale + 0.1 * blast,
              armL: 0.25 + 0.5 * inhale,
              armR: 0.25 + 0.5 * inhale,
              bob: 4 * inhale - 2 * blast,
            });
          }
          const blowing = clock.stage === 'running' || clock.stage === 'paused' ? blast : 0;
          p.gust.alpha = Math.min(1, blowing * 1.6);
          p.gust.position.set(p.x + p.dir * 24 * s, p.y - 92 * s);
          p.gust.scale.x = p.dir * s * (0.6 + 0.6 * blowing);

          for (const n of p.notes) {
            const f = clamp01((progress - n.at) / FLIGHT);
            if (progress >= n.at) gone++;
            const fly = 1 - (1 - f) * (1 - f);
            const wobble = Math.sin(f * 11 + n.spin) * 14 * f;
            const lean = p.dir * (-0.2 * inhale + 0.24 * blast) * 40;
            n.view.alpha = 1 - clamp01((f - 0.55) / 0.45);
            n.view.visible = n.view.alpha > 0.02;
            n.view.position.set(
              p.x + (n.ox + lean + p.dir * fly * 230 * n.slant) * s,
              p.y + (n.oy - fly * 110 * n.rise + wobble * 0.6) * s + (clock.stage === 'timeup' ? -celebratePose(t, p.phase).lift! : 0),
            );
            n.view.rotation = n.tilt + f * n.spin * 1.2;
            n.view.scale.set(s * (1 + 0.2 * f));
          }
        }
        if (gone !== squad.shown) {
          squad.shown = gone;
          squad.label.text = String(gone);
        }
      }
    },
    destroy() {
      root.destroy({ children: true });
    },
  };
};
