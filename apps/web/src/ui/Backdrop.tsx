import type { CSSProperties, JSX } from 'react';
import type { Particles, ThemeLook } from './looks.ts';

/** Where each falling bit starts, how big it is, and how it moves; the theme decides what it looks like. */
const FALLING = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 22 + ((i * 13) % 26),
  time: 11 + ((i * 7) % 10),
  delay: -((i * 5) % 17),
  drift: ((i % 5) - 2) * 7,
  spin: (i % 2 === 0 ? 1 : -1) * (360 + ((i * 90) % 360)),
}));

/** Snow falls slower, smaller, and with more sideways drift than leaves, and does not tumble much. */
const MOTION: Record<Particles, { count: number; size: number; time: number; drift: number; spin: number }> = {
  leaves: { count: 14, size: 1, time: 1, drift: 1, spin: 1 },
  snow: { count: 36, size: 0.5, time: 1.6, drift: 1.4, spin: 0.15 },
  sparkles: { count: 16, size: 0.8, time: 1.2, drift: 1, spin: 0.6 },
};

function Leaf({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <path d="M20 3 C30 8 36 18 33 30 C27 36 13 36 7 30 C4 18 10 8 20 3 Z" fill={color} stroke="#2a1438" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M20 8 L20 37 M20 18 L27 13 M20 24 L13 19" stroke="#2a1438" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.55" />
    </svg>
  );
}

function Snowflake({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <circle cx="20" cy="20" r="16" fill={color} opacity="0.95" />
      <circle cx="14" cy="14" r="5" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

function Sparkle({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <path
        d="M20 2 C22 14 26 18 38 20 C26 22 22 26 20 38 C18 26 14 22 2 20 C14 18 18 14 20 2 Z"
        fill={color}
        stroke="#2a1438"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const SHAPES: Record<Particles, (props: { color: string }) => JSX.Element> = { leaves: Leaf, snow: Snowflake, sparkles: Sparkle };

export function Backdrop({ look }: { look: ThemeLook }) {
  const Shape = look.particles && SHAPES[look.particles];
  const motion = look.particles && MOTION[look.particles];
  const colors = look.palette.confetti;
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden backdrop-sky" aria-hidden>
      {look.pattern === 'lines' ? <div className="absolute inset-0 backdrop-lines" /> : <div className="absolute inset-0 animate-dots backdrop-dots" />}
      {Shape &&
        motion &&
        FALLING.slice(0, motion.count).map((bit, i) => (
          <span
            key={i}
            className="absolute top-0 animate-leaf opacity-90"
            style={
              {
                left: `${bit.left}%`,
                width: bit.size * motion.size,
                height: bit.size * motion.size,
                '--leaf-time': `${bit.time * motion.time}s`,
                '--leaf-delay': `${bit.delay * motion.time}s`,
                '--leaf-drift': `${bit.drift * motion.drift}vw`,
                '--leaf-spin': `${bit.spin * motion.spin}deg`,
              } as CSSProperties
            }
          >
            <Shape color={colors[i % colors.length]!} />
          </span>
        ))}
    </div>
  );
}

export function Sunburst({ className }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden ${className ?? ''}`} aria-hidden>
      <div className="aspect-square w-[160vmax] shrink-0 animate-spin-slow sunburst" />
    </div>
  );
}
