import type { Standing, TieSplit } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useT, type Catalog } from '../i18n/index.ts';
import { textOn } from '../lib/color.ts';
import { MEDALS } from '../lib/text.ts';
import { cn } from '../ui/cn.ts';

export function PlaceMark({ place, className }: { place: number; className?: string }) {
  const t = useT();
  const medal = MEDALS[place - 1];
  return (
    <span className={cn('inline-flex w-[1.5em] shrink-0 justify-center font-display', className)} aria-label={t.stage.standings.place(place)}>
      {medal ?? place}
    </span>
  );
}

/** Why a team level on points with another got a place of its own: `short` for beside the place, `long` in full. */
export const tieSplitText = (t: Catalog, split: Exclude<TieSplit, null>): { short: string; long: string } => t.stage.tieSplit[split];

export function StandingsList({ standings, tv = false, highlightTeamId }: { standings: Standing[]; tv?: boolean; highlightTeamId?: string | null }) {
  const t = useT();
  return (
    <ol className={cn('flex flex-col', tv ? 'gap-[1.3vmin]' : 'gap-2')}>
      {standings.map((row) => (
        <motion.li
          layout
          key={row.team.id}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className={cn(
            'flex items-center rounded-full border-ink bg-paper font-display leading-none',
            tv
              ? 'gap-[1.4vmin] border-[0.4vmin] py-[0.9vmin] pe-[2.4vmin] ps-[1.2vmin] text-[3.3vmin] shadow-[0_0.6vmin_0_0_var(--color-ink)]'
              : 'gap-2.5 border-[2.5px] py-1.5 pe-4 ps-2 text-xl shadow-hard-sm',
            highlightTeamId === row.team.id && 'bg-gold',
          )}
        >
          <PlaceMark place={row.place} />
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full border-ink',
              tv ? 'size-[5vmin] border-[0.35vmin] text-[2.8vmin]' : 'size-9 border-2 text-lg',
            )}
            style={{ background: row.team.color, color: textOn(row.team.color) }}
            aria-hidden
          >
            {row.team.emoji}
          </span>
          <span className="min-w-0 flex-1 truncate">{row.team.name}</span>
          {/* A phone row has no room for words beside the name; the leaderboard spells it out. */}
          {row.decidedBy && (
            <span
              className={cn('shrink-0 font-sans font-semibold text-ink-soft', tv ? 'text-[2vmin]' : 'text-sm')}
              title={tieSplitText(t, row.decidedBy).long}
              aria-label={tieSplitText(t, row.decidedBy).long}
            >
              ⚖️{tv && ` ${tieSplitText(t, row.decidedBy).short}`}
            </span>
          )}
          <span className="tabular-nums">{t.common.points(row.points)}</span>
        </motion.li>
      ))}
    </ol>
  );
}
