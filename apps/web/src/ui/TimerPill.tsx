import { formatClock } from '@playgiving/shared';
import { Timer } from 'lucide-react';
import { cn } from './cn.ts';

/**
 * The display font has no fixed-width digits ("1" is 0.41em wide, "0" 0.64em), so each character gets its own slot,
 * and the clock keeps room for MM:SS: the pill stays the same width as the seconds tick down from 10:00 to 0:00.
 */
const DIGIT = 'w-[0.64em]';
const COLON = 'w-[0.28em]';
const MM_SS = 'min-w-[2.84em]';

export function TimerPill({ ms, hot = false, tv = false, className }: { ms: number; hot?: boolean; tv?: boolean; className?: string }) {
  const clock = formatClock(ms);
  return (
    <div
      role="timer"
      aria-label={clock}
      className={cn(
        'inline-flex items-center rounded-full border-ink font-display leading-none',
        tv
          ? 'gap-[1.2vmin] border-[0.55vmin] px-[3.5vmin] py-[1.2vmin] text-[7.5vmin] shadow-[0_1vmin_0_0_var(--color-ink)]'
          : 'gap-1.5 border-[3px] px-4 py-1.5 text-2xl shadow-hard-sm',
        hot ? 'animate-pulse-hot bg-cranberry text-white' : 'bg-paper text-ink',
        className,
      )}
    >
      <Timer className={tv ? 'size-[5.5vmin]' : 'size-6'} strokeWidth={2.75} aria-hidden />
      <span className={cn('flex justify-center', MM_SS)} aria-hidden>
        {[...clock].map((char, i) => (
          <span key={i} className={cn('text-center', char === ':' ? COLON : DIGIT)}>
            {char}
          </span>
        ))}
      </span>
    </div>
  );
}
