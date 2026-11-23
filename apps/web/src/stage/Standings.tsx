import type { Standing } from '@playgiving/shared';
import { motion } from 'motion/react';
import { textOn } from '../lib/color.ts';
import { MEDALS } from '../lib/text.ts';
import { cn } from '../ui/cn.ts';

export function PlaceMark({ place, className }: { place: number; className?: string }) {
  const medal = MEDALS[place - 1];
  return (
    <span className={cn('inline-flex w-[1.5em] shrink-0 justify-center font-display', className)} aria-label={`Place ${place}`}>
      {medal ?? place}
    </span>
  );
}

export function StandingsList({ standings, tv = false, highlightTeamId }: { standings: Standing[]; tv?: boolean; highlightTeamId?: string | null }) {
  return (
    <ol className={cn('flex flex-col', tv ? 'gap-[1.3vmin]' : 'gap-2')}>
      {standings.map((row) => (
        <motion.li
          layout
          key={row.team.id}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className={cn(
            'flex items-center rounded-full border-ink bg-paper font-display leading-none',
            tv ? 'gap-[1.4vmin] border-[0.4vmin] py-[0.9vmin] pr-[2.4vmin] pl-[1.2vmin] text-[3.3vmin] shadow-[0_0.6vmin_0_0_var(--color-ink)]' : 'gap-2.5 border-[2.5px] py-1.5 pr-4 pl-2 text-xl shadow-hard-sm',
            highlightTeamId === row.team.id && 'bg-gold',
          )}
        >
          <PlaceMark place={row.place} />
          <span
            className={cn('flex shrink-0 items-center justify-center rounded-full border-ink', tv ? 'size-[5vmin] border-[0.35vmin] text-[2.8vmin]' : 'size-9 border-2 text-lg')}
            style={{ background: row.team.color, color: textOn(row.team.color) }}
            aria-hidden
          >
            {row.team.emoji}
          </span>
          <span className="min-w-0 flex-1 truncate">{row.team.name}</span>
          <span className="tabular-nums">
            {row.points}
            <span className={cn('ml-1 font-sans font-semibold text-ink-soft', tv ? 'text-[2vmin]' : 'text-sm')}>pts</span>
          </span>
        </motion.li>
      ))}
    </ol>
  );
}
