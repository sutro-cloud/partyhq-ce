import { turnClock, type LiveClock, type TurnClock } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { serverNow, useServerNow } from '../../api/live.ts';
import { lineup } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { textOn } from '../../lib/color.ts';
import { cn } from '../../ui/cn.ts';
import { TimerPill } from '../../ui/TimerPill.tsx';
import { castFromRosters } from '../cast.ts';
import { PhoneLineup } from '../PhoneLineup.tsx';
import { Scene } from '../Scene.tsx';
import type { GameViewProps, StateOf } from '../Stage.tsx';
import { TurnStrip } from './TurnStrip.tsx';

type TurnState = StateOf<'turn'>;

/** The scenes speak the game clock; a turn waiting to start reads as the calm before GO. */
function asGameClock(clock: TurnClock): LiveClock {
  if (clock.stage === 'draw') return { stage: 'countdown', count: 1, untilGoMs: 1, durationMs: clock.durationMs };
  return clock;
}

/**
 * A countdown or stopwatch game played one team at a time: the game's animation with just this
 * team's characters, their own clock, and how every team has done so far.
 */
export function TeamTurnView({ state, show, tv, game }: GameViewProps<TurnState>) {
  const t = useT();
  const clock = turnClock(state, useServerNow(100));
  const teamId = state.rounds[state.index]![0]!;
  const team = show.teamById.get(teamId);
  const rosters = useMemo(() => lineup(show, game).filter((r) => r.team.id === teamId), [show, game, teamId]);
  const cast = useMemo(() => castFromRosters(rosters), [rosters]);
  const counting = game.type === 'countdown';
  const shownMs =
    clock.stage === 'draw'
      ? counting
        ? clock.durationMs
        : 0
      : clock.stage === 'timeup'
        ? counting
          ? 0
          : clock.durationMs
        : counting
          ? clock.remainingMs
          : clock.elapsedMs;
  const hot = clock.stage === 'timeup' || (counting && clock.stage === 'running' && clock.remainingMs <= 10_000);
  if (!team) return null;

  return (
    <div className={cn('overflow-hidden', tv ? 'absolute inset-0' : 'relative rounded-[1.75rem] border-[3px] border-ink shadow-hard backdrop-sky')}>
      {tv && <Scene scene={game.scene} cast={cast} getClock={() => asGameClock(turnClock(state, serverNow()))} className="absolute inset-0" />}
      {/* On the TV the overlay floats over the animation; on a phone it is the card itself, the lineup in its flow. */}
      <div className={cn('pointer-events-none flex flex-col items-center', tv ? 'absolute inset-0' : 'relative min-h-64 pb-3')}>
        <div className={cn('flex w-full items-start justify-between', tv ? 'gap-[2vmin] p-[2.2vmin]' : 'gap-2 p-2')}>
          <span
            className={cn(
              'rounded-full border-ink font-display leading-none',
              tv ? 'border-[0.5vmin] px-[2.6vmin] py-[1.2vmin] text-[4.4vmin] shadow-[0_0.8vmin_0_0_var(--color-ink)]' : 'border-2 px-2.5 py-1 text-sm',
            )}
            style={{ background: team.color, color: textOn(team.color) }}
          >
            {team.emoji} {t.stage.turn.teamTurn(team.name)}
          </span>
          {/* Up top, clear of the players along the bottom of the track; on a phone, a row of its own. */}
          {tv && (
            <div className="flex min-w-0 flex-1 justify-center pt-[1vmin]">
              <TurnStrip state={state} game={game} show={show} tv={tv} />
            </div>
          )}
          <TimerPill ms={shownMs} hot={hot} tv={tv} className={tv ? undefined : 'text-xl'} />
        </div>
        {!tv && (
          <div className="px-2">
            <TurnStrip state={state} game={game} show={show} tv={tv} />
          </div>
        )}
        {!tv && <PhoneLineup rosters={rosters} className="pt-3" />}
        <div className="flex flex-1 items-center justify-center">
          <AnimatePresence mode="wait">
            {clock.stage === 'draw' && (
              <motion.p
                key="ready"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                className={cn('font-display text-cream ink-outline', tv ? 'text-[9vmin]' : 'text-3xl')}
              >
                {t.stage.turn.getReady}
              </motion.p>
            )}
            {clock.stage === 'paused' && (
              <motion.p
                key="paused"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={cn('font-display text-cream ink-outline', tv ? 'text-[9vmin]' : 'text-3xl')}
              >
                {t.stage.turn.paused}
              </motion.p>
            )}
            {clock.stage === 'timeup' && (
              <motion.p
                key="up"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                className={cn('font-display text-gold ink-outline', tv ? 'text-[11vmin]' : 'text-3xl')}
              >
                {t.stage.turn.timeUp}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
