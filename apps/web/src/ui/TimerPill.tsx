import { formatClock } from '@playgiving/shared';
import { Timer } from 'lucide-react';
import { cn } from './cn.ts';

export function TimerPill({ ms, hot = false, tv = false, className }: { ms: number; hot?: boolean; tv?: boolean; className?: string }) {
  return (
    <div
      role="timer"
      className={cn(
        'inline-flex items-center rounded-full border-ink font-display tabular-nums leading-none',
        tv
          ? 'gap-[1.2vmin] border-[0.55vmin] px-[3.5vmin] py-[1.2vmin] text-[9vmin] shadow-[0_1vmin_0_0_var(--color-ink)]'
          : 'gap-1.5 border-[3px] px-4 py-1.5 text-3xl shadow-hard-sm',
        hot ? 'animate-pulse-hot bg-cranberry text-white' : 'bg-paper text-ink',
        className,
      )}
    >
      <Timer className={tv ? 'size-[6.5vmin]' : 'size-6'} strokeWidth={2.75} />
      {formatClock(ms)}
    </div>
  );
}
