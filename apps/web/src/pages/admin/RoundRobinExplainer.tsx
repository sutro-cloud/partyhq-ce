import { formatClock, roundRobinSchedule, type Team } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { textOn } from '../../lib/color.ts';
import { cn } from '../../ui/cn.ts';

const STEP_MS = 1600;
/** The schedule replays after a beat on the finished picture. */
const REST_STEPS = 2;

/**
 * Shows the host how a round robin will run with the teams actually playing: the teams sit in a
 * circle, and the animation walks through the real schedule, joining each pair as they meet.
 */
export function RoundRobinExplainer({ teams, durationSec }: { teams: Team[]; durationSec: number }) {
  const schedule = roundRobinSchedule(teams.map((t) => t.id));
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (schedule.length === 0) return;
    const timer = setInterval(() => setStep((s) => (s + 1) % (schedule.length + REST_STEPS)), STEP_MS);
    return () => clearInterval(timer);
  }, [schedule.length]);

  if (teams.length < 2) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 font-semibold text-ink-soft">
        A round robin needs at least two teams in this game. Add teams, or change who plays.
      </p>
    );
  }

  const current = step < schedule.length ? step : -1;
  const at = (id: string) => {
    const i = teams.findIndex((t) => t.id === id);
    const angle = (i / teams.length) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + Math.cos(angle) * 36, y: 50 + Math.sin(angle) * 36 };
  };
  const playing = current >= 0 ? schedule[current]! : null;
  const matches = schedule.length;
  const total = formatClock(matches * durationSec * 1000);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-[3px] border-ink bg-paper p-3" aria-label="How the round robin will run">
      <p className="font-semibold">
        {teams.length} teams → {matches} match{matches === 1 ? '' : 'es'}. Each team plays {teams.length - 1}. Up to {total} in all.
      </p>
      <div className="relative mx-auto aspect-square w-full max-w-72">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
          {schedule.map(([a, b], i) => {
            if (i > (current === -1 ? matches - 1 : current)) return null;
            const [p, q] = [at(a), at(b)];
            const live = i === current;
            return (
              <motion.line
                key={`${a}-${b}`}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke="var(--color-ink)"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1, strokeWidth: live ? 2.4 : 1, opacity: live ? 1 : 0.25 }}
                transition={{ duration: 0.45 }}
              />
            );
          })}
        </svg>
        {teams.map((team) => {
          const { x, y } = at(team.id);
          const on = playing?.includes(team.id) ?? false;
          return (
            <motion.span
              key={team.id}
              className="absolute flex max-w-[44%] -translate-x-1/2 -translate-y-1/2 items-center gap-1 truncate rounded-full border-[2.5px] border-ink px-2 py-0.5 font-display text-sm leading-tight"
              style={{ left: `${x}%`, top: `${y}%`, background: team.color, color: textOn(team.color) }}
              animate={{ scale: on ? 1.25 : 1, opacity: playing && !on ? 0.45 : 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 18 }}
            >
              <span aria-hidden>{team.emoji}</span>
              <span className="truncate">{team.name}</span>
            </motion.span>
          );
        })}
        {playing && (
          <motion.span
            key={current}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-3xl text-gold ink-outline"
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 14 }}
          >
            VS
          </motion.span>
        )}
      </div>
      <ol className="flex flex-col gap-1">
        {schedule.map(([a, b], i) => {
          const [ta, tb] = [teams.find((t) => t.id === a)!, teams.find((t) => t.id === b)!];
          return (
            <li
              key={`${a}-${b}`}
              className={cn('flex items-center gap-2 rounded-xl px-2 py-1 text-sm font-semibold transition-colors', i === current ? 'bg-gold' : 'text-ink-soft')}
            >
              <span className="w-16 shrink-0 font-display">Match {i + 1}</span>
              <span className="truncate">
                {ta.emoji} {ta.name} vs {tb.emoji} {tb.name}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-ink-soft">The most match wins takes 1st. Teams with the same number of wins are split by their total winning time: faster wins rank higher.</p>
    </div>
  );
}
