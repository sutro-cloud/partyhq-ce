import { formatClock, type Game } from '@playgiving/shared';
import { motion } from 'motion/react';
import type { Show } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { textOn } from '../../lib/color.ts';
import { cn } from '../../ui/cn.ts';
import { finishes } from '../gameClock.ts';
import type { StateOf } from '../Stage.tsx';
import { PlaceMark } from '../Standings.tsx';

type TurnState = StateOf<'turn'>;

/** Every team's turn so far: its time and place if it guessed, a cross if it did not, or still to come. */
export function TurnStrip({ state, game, show, tv }: { state: TurnState; game: Game; show: Show; tv: boolean }) {
  const t = useT();
  const { finished } = finishes(show, game, state.checkpoints);
  return (
    <div className={cn('flex flex-wrap items-center justify-center', tv ? 'gap-[1.4vmin]' : 'gap-1.5')}>
      {state.rounds.map(([teamId], i) => {
        if (!teamId) return null;
        const team = show.teamById.get(teamId);
        if (!team) return null;
        const done = finished.find((f) => f.team.id === teamId);
        const current = i === state.index;
        return (
          <motion.div
            key={teamId}
            layout
            className={cn(
              'flex items-center rounded-full border-ink font-display leading-none',
              tv ? 'gap-[1vmin] border-[0.45vmin] py-[0.8vmin] pe-[2vmin] ps-[1.2vmin] text-[3vmin]' : 'gap-1 border-2 py-1 pe-2.5 ps-1.5 text-sm',
              current && (tv ? 'scale-110 shadow-[0_0.7vmin_0_0_var(--color-ink)]' : 'shadow-hard-sm'),
              !current && i > state.index && 'opacity-60',
            )}
            style={{ background: team.color, color: textOn(team.color) }}
          >
            <span aria-hidden>{team.emoji}</span>
            <span>{team.name}</span>
            {done ? (
              <>
                <PlaceMark place={done.rank} />
                <span className={cn('rounded-full bg-paper text-ink tabular-nums', tv ? 'px-[1.2vmin] py-[0.4vmin]' : 'px-1.5 py-0.5')}>
                  {formatClock(done.atMs)}
                </span>
              </>
            ) : i < state.index ? (
              <span aria-label={t.stage.turn.noGuess}>✗</span>
            ) : current ? (
              <span className={cn('rounded-full bg-paper text-ink', tv ? 'px-[1.2vmin] py-[0.4vmin]' : 'px-1.5 py-0.5')}>{t.stage.turn.now}</span>
            ) : null}
          </motion.div>
        );
      })}
    </div>
  );
}
