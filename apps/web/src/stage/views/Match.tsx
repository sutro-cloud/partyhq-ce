import { formatClock, turnClock, type Game, type Team } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useServerNow } from '../../api/live.ts';
import { lineup, type Show } from '../../api/queries.ts';
import { sounds } from '../../lib/audio.ts';
import { textOn } from '../../lib/color.ts';
import { cn } from '../../ui/cn.ts';
import { TimerPill } from '../../ui/TimerPill.tsx';
import { Character } from '../Character.tsx';
import { matchStandings } from '../gameClock.ts';
import type { GameViewProps, StateOf } from '../Stage.tsx';
import { PlaceMark } from '../Standings.tsx';

type TurnState = StateOf<'turn'>;

/** How many matches the schedule strip shows around the current one, so eight teams' 28 matches still fit. */
const STRIP_BEFORE = 2;
const STRIP_AFTER = 3;

function TeamSide({ team, show, game, tv, mood }: { team: Team; show: Show; game: Game; tv: boolean; mood: 'happy' | 'cheer' }) {
  const players = lineup(show, game).find((r) => r.team.id === team.id)?.players ?? [];
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <div
        className={cn(
          'max-w-full truncate rounded-full border-ink font-display leading-none',
          tv ? 'border-[0.55vmin] px-[3vmin] py-[1.2vmin] text-[5vmin] shadow-[0_0.9vmin_0_0_var(--color-ink)]' : 'border-[3px] px-3 py-1.5 text-lg shadow-hard-sm',
        )}
        style={{ background: team.color, color: textOn(team.color) }}
      >
        {team.emoji} {team.name}
      </div>
      {tv && (
        <div className="mt-[1.5vmin] flex items-end justify-center">
          {players.slice(0, 6).map((player, i) => (
            <div key={player.id} style={{ marginLeft: i === 0 ? 0 : '-2.2vmin' }}>
              <Character player={player} color={team.color} mood={mood} size={7.5} unit="vmin" delay={i * 0.17} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A round robin match: two teams, one stopwatch. The TV shows who is up, the schedule around this
 * match with each finished match's winner, and the table of wins.
 */
export function MatchView({ state, show, tv, game }: GameViewProps<TurnState>) {
  const now = useServerNow(100);
  const clock = turnClock(state, now);
  const [a, b] = state.rounds[state.index]!.map((id) => show.teamById.get(id));
  const timeup = clock.stage === 'timeup';
  const shownMs = clock.stage === 'draw' ? 0 : timeup ? clock.durationMs : clock.elapsedMs;
  const table = matchStandings(show, game, state.checkpoints);
  const anyWins = state.checkpoints.length > 0;

  // The TV starts each match with GO and ends a timed-out one with the whistle.
  const wasRunning = useRef(clock.stage);
  useEffect(() => {
    if (tv && clock.stage === 'running' && wasRunning.current === 'draw') sounds.go();
    if (tv && timeup && wasRunning.current !== 'timeup') sounds.whistle();
    wasRunning.current = clock.stage;
  }, [tv, clock.stage, timeup]);

  const first = Math.max(0, state.index - STRIP_BEFORE);
  const strip = state.rounds.slice(first, state.index + STRIP_AFTER + 1).map((round, k) => ({ round, at: first + k }));
  const chip = tv ? 'gap-[0.8vmin] border-[0.4vmin] px-[1.6vmin] py-[0.7vmin] text-[2.6vmin]' : 'gap-1 border-2 px-2 py-1 text-xs';

  return (
    <div
      className={cn(
        'flex flex-col items-center',
        tv ? 'absolute inset-0 gap-[2vmin] p-[3vmin]' : 'relative gap-3 overflow-hidden rounded-[1.75rem] border-[3px] border-ink bg-cream p-3 shadow-hard',
      )}
    >
      <div className={cn('flex w-full items-center justify-between', tv ? 'gap-[2vmin]' : 'gap-2')}>
        <p
          className={cn(
            'truncate rounded-full border-ink bg-gold font-display leading-none',
            tv ? 'border-[0.45vmin] px-[2.4vmin] py-[1.2vmin] text-[3.6vmin] shadow-[0_0.7vmin_0_0_var(--color-ink)]' : 'border-2 px-2.5 py-1.5 text-sm',
          )}
        >
          🤼 {game.name} · Match {state.index + 1} of {state.rounds.length}
        </p>
        <TimerPill ms={shownMs} hot={timeup} tv={tv} className={tv ? undefined : 'text-xl'} />
      </div>

      <motion.div
        key={state.index}
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 240, damping: 16 }}
        className={cn('flex w-full items-start', tv ? 'gap-[2vmin] px-[4vmin]' : 'gap-2')}
      >
        {a && <TeamSide team={a} show={show} game={game} tv={tv} mood={clock.stage === 'running' ? 'cheer' : 'happy'} />}
        <motion.span
          className={cn('shrink-0 self-center font-display text-gold ink-outline', tv ? 'text-[11vmin]' : 'text-3xl')}
          animate={{ scale: [1, 1.15, 1], rotate: [-4, 4, -4] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        >
          VS
        </motion.span>
        {b && <TeamSide team={b} show={show} game={game} tv={tv} mood={clock.stage === 'running' ? 'cheer' : 'happy'} />}
      </motion.div>

      <div className={cn('flex w-full flex-1 items-center justify-center', tv ? 'min-h-0' : 'min-h-12')}>
        <AnimatePresence mode="wait">
          {clock.stage === 'draw' && (
            <motion.p
              key="ready"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={cn('font-display text-cream ink-outline', tv ? 'text-[7vmin]' : 'text-2xl')}
            >
              Get ready…
            </motion.p>
          )}
          {timeup && (
            <motion.p
              key="up"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              className={cn('font-display text-gold ink-outline', tv ? 'text-[8vmin]' : 'text-2xl')}
            >
              Time's up! No winner
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className={cn('flex w-full flex-col items-center', tv ? 'gap-[1.6vmin]' : 'gap-2')}>
        <div className={cn('flex flex-wrap items-center justify-center', tv ? 'gap-[1vmin]' : 'gap-1')}>
          {strip.map(({ round, at }) => {
            const win = state.checkpoints.find((c) => c.round === at);
            const current = at === state.index;
            return (
              <span
                key={at}
                className={cn('flex items-center rounded-full border-ink font-display leading-none', chip, current ? 'bg-gold' : 'bg-paper', at > state.index && 'opacity-60')}
              >
                {round.map((id, k) => {
                  const team = show.teamById.get(id);
                  return (
                    <span key={id} className={cn('flex items-center', win && win.teamId !== id && 'opacity-40')}>
                      {k > 0 && <span className="mx-[0.4em] text-ink-soft">v</span>}
                      {team?.emoji} {team?.name}
                    </span>
                  );
                })}
                {win ? <span className="ml-[0.4em]">✓ {formatClock(win.atMs)}</span> : at < state.index ? <span className="ml-[0.4em] text-ink-soft">draw</span> : null}
              </span>
            );
          })}
        </div>
        <div className={cn('flex flex-wrap items-center justify-center', tv ? 'gap-[1.4vmin]' : 'gap-1.5')}>
          {table.map((row) => (
            <motion.div
              key={row.team.id}
              layout
              className={cn(
                'flex items-center rounded-full border-ink font-display leading-none',
                tv ? 'gap-[1vmin] border-[0.45vmin] py-[0.8vmin] pr-[2vmin] pl-[1.2vmin] text-[3vmin]' : 'gap-1 border-2 py-1 pr-2.5 pl-1.5 text-sm',
              )}
              style={{ background: row.team.color, color: textOn(row.team.color) }}
            >
              {anyWins && <PlaceMark place={row.rank} />}
              <span aria-hidden>{row.team.emoji}</span>
              <span>{row.team.name}</span>
              <span className={cn('rounded-full bg-paper text-ink tabular-nums', tv ? 'px-[1.2vmin] py-[0.4vmin]' : 'px-1.5 py-0.5')}>
                🏆 {row.wins}
                {row.wins > 0 && ` · ${formatClock(row.totalMs)}`}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
