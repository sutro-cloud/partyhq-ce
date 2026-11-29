import type { Player } from '@playgiving/shared';
import { motion, type TargetAndTransition } from 'motion/react';
import { useState } from 'react';
import { darken } from '../lib/color.ts';
import { HeadCanvas } from './HeadCanvas.tsx';
import { faceFor, type Mood } from './moods.ts';

/**
 * A whole character in HTML (head, body, two-part arms, legs) acting out a mood on a loop. The
 * game scenes draw characters in Pixi; this is for screens without a scene, like the podium.
 * Every length is a share of `size`, the head's width, in `unit` (vmin on the TV, rem on phones).
 */
type Pose = { body: TargetAndTransition; arm: number[]; forearm: number[]; head?: TargetAndTransition; duration: number };

/** Arm angles are for the left arm, in degrees from hanging straight down; the right arm mirrors them. */
const POSES: Record<Mood, Pose> = {
  happy: { body: { y: [0, -0.06, 0] }, arm: [18, 32, 18], forearm: [0, 10, 0], duration: 1.6 },
  cheer: { body: { y: [0, -0.32, 0, -0.18, 0] }, arm: [150, 172, 150, 168, 150], forearm: [0, 15, 0, 10, 0], head: { rotate: [-4, 4, -4] }, duration: 1.1 },
  flex: { body: { y: [0, -0.04, 0], rotate: [-3, 3, -3] }, arm: [92, 96, 92], forearm: [85, 120, 85], head: { rotate: [0, -6, 0] }, duration: 1.3 },
  sad: {
    body: { y: [0.04, 0.07, 0.04], rotate: [-4, 4, -4], scaleY: [0.96, 0.93, 0.96] },
    arm: [6, 2, 6],
    forearm: [0, 4, 0],
    head: { rotate: [10, 6, 10] },
    duration: 3,
  },
};

/** How far (share of head width) and how slowly each mood wanders side to side. */
const WANDER: Record<Mood, { x: number[]; duration: number }> = {
  happy: { x: [0, 0.08, 0, -0.08, 0], duration: 3.2 },
  cheer: { x: [0, 0.16, 0, -0.16, 0], duration: 2.6 },
  flex: { x: [0, 0.1, 0, -0.1, 0], duration: 3.4 },
  sad: { x: [0, 0.05, 0, -0.05, 0], duration: 5 },
};

export function Character({
  player,
  color,
  mood,
  size,
  unit,
  delay = 0,
}: {
  player: Player;
  color: string;
  mood: Mood;
  size: number;
  unit: 'vmin' | 'rem';
  delay?: number;
}) {
  const [cutout, setCutout] = useState(true);
  const u = (share: number) => `${share * size}${unit}`;
  const pose = POSES[mood];
  const loop = { duration: pose.duration, delay, repeat: Infinity, ease: 'easeInOut' as const };
  const scale = (values: unknown) => (Array.isArray(values) ? values.map((v) => (typeof v === 'number' ? u(v) : v)) : values);
  const shade = darken(color, 0.22);
  // A slow side-to-side wander on its own rhythm, so a crowd shuffles around instead of bouncing in lockstep.
  const wander = WANDER[mood];
  const drift = { duration: wander.duration + (delay % 0.7), delay: delay * 1.3, repeat: Infinity, ease: 'easeInOut' as const };
  const heading = Math.round(delay / 0.17) % 2 === 0 ? 1 : -1;
  const border = `${Math.max(0.035 * size, unit === 'rem' ? 0.09 : 0.25)}${unit} solid var(--color-ink)`;

  const arm = (side: 1 | -1) => (
    <motion.div
      className="absolute top-0"
      style={{ [side === 1 ? 'left' : 'right']: u(-0.06), width: u(0.15), height: u(0.3), transformOrigin: '50% 10%' }}
      animate={{ rotate: pose.arm.map((deg) => deg * side) }}
      transition={loop}
    >
      <div className="absolute inset-0 rounded-full" style={{ background: color, border }} />
      <motion.div
        className="absolute left-0"
        style={{ top: u(0.24), width: u(0.15), height: u(0.24), transformOrigin: '50% 10%' }}
        animate={{ rotate: pose.forearm.map((deg) => deg * side) }}
        transition={loop}
      >
        <div className="absolute inset-0 rounded-full" style={{ background: color, border }} />
        <div className="absolute left-1/2 -translate-x-1/2 rounded-full bg-cream" style={{ top: u(0.17), width: u(0.17), height: u(0.15), border }} />
      </motion.div>
    </motion.div>
  );

  return (
    <motion.div className="relative shrink-0" animate={{ x: wander.x.map((share) => u(share * heading)) }} transition={drift}>
      <motion.div
        className="relative flex flex-col items-center"
        style={{ width: u(cutout ? 1 : 0.8), transformOrigin: '50% 100%' }}
        animate={{ ...pose.body, y: scale(pose.body.y) } as TargetAndTransition}
        transition={loop}
      >
        <motion.div
          className="relative z-20"
          style={{ marginBottom: u(cutout ? -0.13 : -0.12), transformOrigin: '50% 90%' }}
          animate={pose.head}
          transition={loop}
        >
          <HeadCanvas
            url={faceFor(player, mood)}
            name={player.name}
            color={color}
            onBaked={(head) => setCutout(head.cutout)}
            className="block"
            style={{ width: u(cutout ? 1 : 0.8), height: u(cutout ? 1 : 0.8) }}
          />
        </motion.div>
        <div className="relative z-10" style={{ width: u(0.62), height: u(0.46) }}>
          {arm(1)}
          {arm(-1)}
          <div className="absolute inset-0" style={{ background: color, border, borderRadius: `${u(0.24)} ${u(0.24)} ${u(0.16)} ${u(0.16)}` }} />
        </div>
        <div className="flex" style={{ gap: u(0.1), marginTop: u(-0.03) }}>
          <div className="rounded-b-full" style={{ width: u(0.16), height: u(0.18), background: shade, border }} />
          <div className="rounded-b-full" style={{ width: u(0.16), height: u(0.18), background: shade, border }} />
        </div>
      </motion.div>
    </motion.div>
  );
}
