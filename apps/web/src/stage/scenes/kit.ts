import type { LiveClock } from '@playgiving/shared';
import type { Pose } from './bobblehead.ts';

export const TAU = Math.PI * 2;

/** Small seeded generator so a scene looks the same on the TV and on every phone. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
export const frac = (n: number): number => n - Math.floor(n);

export function progressOf(clock: LiveClock): number {
  if (clock.stage === 'running' || clock.stage === 'paused') return clamp01(clock.progress);
  return clock.stage === 'timeup' ? 1 : 0;
}

export function idlePose(t: number, phase: number): Pose {
  const breath = Math.sin(t * 2.6 + phase * TAU);
  return { bob: 1.5 + breath * 2.5, squash: 1 - 0.015 * (1 + breath), tilt: Math.sin(t * 1.1 + phase * 9) * 0.05 };
}

/** One jump: `u` runs 0→1 over the cycle, with a short ground contact that squashes. */
export function jumpPose(u: number, height: number): Pose {
  const CONTACT = 0.16;
  if (u < CONTACT) {
    const press = Math.sin((u / CONTACT) * Math.PI);
    return { lift: 0, squash: 1 - 0.24 * press, armL: 0.5, armR: 0.5, stride: 0.12 * press };
  }
  const a = (u - CONTACT) / (1 - CONTACT);
  const arc = 4 * a * (1 - a);
  return {
    lift: height * arc,
    squash: 1 + 0.1 * Math.abs(1 - 2 * a),
    armL: 0.6 + 2 * arc,
    armR: 0.6 + 2 * arc,
    stride: 0.4 * arc,
    bob: 3 * arc,
  };
}

export function celebratePose(t: number, phase: number): Pose {
  const pose = jumpPose(frac(t * 1.5 + phase * 0.35), 62);
  return { ...pose, armL: 2.5, armR: 2.5, tilt: Math.sin(t * 7 + phase * TAU) * 0.1 };
}

export type Rect = { x: number; y: number; w: number; h: number };
export type Slot = { x: number; y: number };
export type Packing = { headPx: number; zones: (Rect & { slots: Slot[] })[] };

/** Horizontal room one character needs, in head widths: the head plus arms and a name tag. */
const CELL_W = 1.3;

/** Body plus name tag plus a little air: rows this far apart never cover each other. */
export const ROW_CLEAR = 1.98;

export type PackOptions = {
  /** Head widths needed above the back row's feet: the body plus whatever the scene adds overhead. */
  topRoom: number;
  /** Head widths between rows of one team. ROW_CLEAR keeps a row's name tags clear of the heads in front. */
  rowPitch: number;
  /** Head widths below the front row's feet. */
  bottomRoom: number;
  maxHeadPx: number;
  /** Forces every team onto one row of zones (for scenes with something above each team). */
  singleRow?: boolean;
  /** Head widths between neighbours in a row; below CELL_W, arms overlap and name tags nearly touch. */
  cellW?: number;
};

/** Each extra row costs this share of the score, so a slightly smaller single row beats a stack. */
const ROW_PENALTY = 0.88;

type TeamFit = { head: number; score: number };

function fitTeam(count: number, w: number, h: number, o: PackOptions): TeamFit {
  let best: TeamFit = { head: 0, score: 0 };
  const cellW = o.cellW ?? CELL_W;
  for (let cols = 1; cols <= Math.max(1, count); cols++) {
    const rows = Math.ceil(Math.max(1, count) / cols);
    const head = Math.min(w / (cols * cellW), h / (o.topRoom + (rows - 1) * o.rowPitch + o.bottomRoom), o.maxHeadPx);
    const score = head * ROW_PENALTY ** (rows - 1);
    if (score > best.score) best = { head, score };
  }
  return best;
}

/**
 * Gives each team its own zone and each character a spot for its feet, choosing the
 * zone grid that lets characters be as large as possible. Works for 1–8 teams of any size.
 */
export function packTeams(counts: number[], area: Rect, o: PackOptions): Packing {
  const n = Math.max(1, counts.length);
  let best = { head: 0, score: 0, zoneCols: n };
  for (let zoneCols = o.singleRow ? n : 1; zoneCols <= n; zoneCols++) {
    const zoneRows = Math.ceil(n / zoneCols);
    const fits = counts.map((count) => fitTeam(count, (area.w / zoneCols) * 0.9, area.h / zoneRows, o));
    // Everyone is drawn at the size of the most cramped team.
    const worst = fits.reduce((a, b) => (b.score < a.score ? b : a), { head: o.maxHeadPx, score: o.maxHeadPx });
    if (worst.score > best.score) best = { ...worst, zoneCols };
  }

  const { head, zoneCols } = best;
  const cellW = o.cellW ?? CELL_W;
  const zoneRows = Math.ceil(n / zoneCols);
  const zw = area.w / zoneCols;
  const zh = area.h / zoneRows;
  const zones = counts.map((count, i) => {
    const zoneRow = Math.floor(i / zoneCols);
    const inRow = zoneRow === zoneRows - 1 ? n - zoneRow * zoneCols : zoneCols;
    const rowLeft = area.x + (area.w - inRow * zw) / 2;
    const zone: Rect = { x: rowLeft + (i % zoneCols) * zw, y: area.y + zoneRow * zh, w: zw, h: zh };

    // At the shared head size a team may fit more per row than its own best fit assumed.
    // The epsilon keeps an exact fit from rounding down to one column too few.
    const perRow = Math.max(1, Math.floor((zw * 0.9) / (head * cellW) + 1e-6));
    const rows = Math.ceil(count / perRow);
    // Spread the team evenly over the rows it needs (5 becomes 3 + 2, not 4 + 1).
    const cols = Math.ceil(count / Math.max(1, rows));
    const frontY = zone.y + zone.h - o.bottomRoom * head;
    const slots: Slot[] = [];
    for (let k = 0; k < count; k++) {
      const row = Math.floor(k / cols);
      const rowCount = row === rows - 1 ? count - row * cols : cols;
      const col = k % cols;
      slots.push({
        x: zone.x + zone.w / 2 + (col - (rowCount - 1) / 2) * head * cellW,
        y: frontY - (rows - 1 - row) * o.rowPitch * head,
      });
    }
    return { ...zone, slots };
  });
  return { headPx: head, zones };
}
