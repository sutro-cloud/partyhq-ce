import { formatClock, gameSong, liveClock, type Game, type GameType, type LiveClock } from '@playgiving/shared';
import { Pause } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import { serverNow, useServerNow } from '../../api/live.ts';
import { lineup, type Show } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { textOn } from '../../lib/color.ts';
import { sounds } from '../../lib/audio.ts';
import { cn } from '../../ui/cn.ts';
import { TimerPill } from '../../ui/TimerPill.tsx';
import { castFromRosters } from '../cast.ts';
import { finishes, timerMs } from '../gameClock.ts';
import { PlaceMark } from '../Standings.tsx';
import { PhoneLineup } from '../PhoneLineup.tsx';
import { Scene } from '../Scene.tsx';
import { SongPlayer } from '../SongPlayer.tsx';
import { celebrate } from '../celebrate.ts';
import type { GameViewProps, StateOf } from '../Stage.tsx';

type PlayState = StateOf<'playing' | 'paused'>;

const HOT_MS = 10_000;
const GO_VISIBLE_MS = 900;

function starburst(points: number, inner: number): string {
  const corners = Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 === 0 ? 50 : 50 * inner;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    return `${(50 + radius * Math.cos(angle)).toFixed(2)}% ${(50 + radius * Math.sin(angle)).toFixed(2)}%`;
  });
  return `polygon(${corners.join(',')})`;
}

const SPLAT_SHAPE = starburst(14, 0.8);

/** Only the main screen passes `enabled`: thirty phones beeping a beat apart would be chaos. */
function useGameCues(clock: LiveClock, type: GameType, enabled: boolean) {
  const previous = useRef<LiveClock['stage'] | null>(null);
  const count = clock.stage === 'countdown' ? clock.count : 0;
  const { stage } = clock;

  useEffect(() => {
    if (enabled && count > 0) sounds.tick();
  }, [enabled, count]);

  useEffect(() => {
    if (!enabled) return;
    const before = previous.current;
    previous.current = stage;
    // A screen that joins mid-game must not replay the cues, so each one needs its real transition.
    if (stage === 'running' && before === 'countdown') sounds.go();
    // Time's up ends a countdown or stopwatch game: celebrate. In a word everybody is guessing it means nobody did.
    if (stage === 'timeup' && before === 'running') {
      if (type === 'guess') sounds.whistle();
      else celebrate();
    }
  }, [enabled, stage, type]);
}

function Countdown({ label, tv, go = false }: { label: string; tv: boolean; go?: boolean }) {
  return (
    <motion.span
      className={cn('absolute font-display leading-none ink-outline [--ol:0.035em]', go ? 'text-leaf' : 'text-gold', tv ? 'text-[40vmin]' : 'text-[8rem]')}
      initial={{ scale: 1.6, opacity: 0, rotate: -10 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      exit={{ scale: 0.4, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 16 }}
    >
      {label}
    </motion.span>
  );
}

/**
 * Guess the word with every team at once: the word over the animation for the clue-givers, or,
 * during the 3, 2, 1, a reminder to the guessers to turn away. Phones never show the word.
 */
function SharedWordCard({ word, counting, tv }: { word: string; counting: boolean; tv: boolean }) {
  const t = useT();
  const text = counting ? `🙈 ${t.stage.playing.guessersTurnAway}` : tv ? word : `🤫 ${t.stage.playing.wordOnTv}`;
  return (
    <div className="absolute inset-x-0 top-[22%] flex justify-center">
      <motion.div
        key={counting ? 'turn-away' : text}
        initial={{ rotateX: 90, scale: 0.7, opacity: 0 }}
        animate={{ rotateX: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
        className={cn(
          'max-w-[90%] border-ink bg-cream text-center font-display leading-[1.05] text-ink',
          tv
            ? 'rounded-[4vmin] border-[0.7vmin] px-[5vmin] py-[2.5vmin] shadow-[0_1.4vmin_0_0_var(--color-ink)]'
            : 'rounded-2xl border-[3px] px-4 py-2 shadow-hard-sm',
          tv ? (counting ? 'text-[6vmin]' : word.length > 18 ? 'text-[8vmin]' : 'text-[12vmin]') : 'text-lg',
        )}
        style={{ transformPerspective: 900 }}
      >
        {text}
      </motion.div>
    </div>
  );
}

/** The teams that reached their checkpoint, with the place each earns and its finish time. */
function FinishBoard({ state, game, show, tv }: { state: PlayState; game: Game; show: Show; tv: boolean }) {
  const { finished } = finishes(show, game, state.checkpoints);
  return (
    <div className={cn('absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-center', tv ? 'gap-[1.4vmin] p-[2.2vmin]' : 'gap-1.5 p-2')}>
      <AnimatePresence>
        {finished.map(({ team, atMs, rank }) => (
          <motion.div
            key={team.id}
            layout
            initial={{ y: 60, scale: 0.6, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 18 }}
            className={cn(
              'flex items-center rounded-full border-ink font-display leading-none',
              tv
                ? 'gap-[1vmin] border-[0.45vmin] py-[0.8vmin] pe-[2.2vmin] ps-[1.2vmin] text-[3.4vmin] shadow-[0_0.7vmin_0_0_var(--color-ink)]'
                : 'gap-1 border-2 py-1 pe-2.5 ps-1.5 text-sm',
            )}
            style={{ background: team.color, color: textOn(team.color) }}
          >
            <PlaceMark place={rank} />
            <span aria-hidden>{team.emoji}</span>
            <span>{team.name}</span>
            <span className={cn('rounded-full bg-paper text-ink tabular-nums', tv ? 'px-[1.2vmin] py-[0.4vmin]' : 'px-1.5 py-0.5')}>{formatClock(atMs)}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function PlayOverlay({ state, game, show, tv }: { state: PlayState; game: Game; show: Show; tv: boolean }) {
  const t = useT();
  const now = useServerNow(100);
  const clock = liveClock(state, now);
  useGameCues(clock, game.type, tv);
  const song = gameSong(game, show.settings);

  const shownMs = timerMs(game, state, clock);
  // Only a countdown warns that time is running out; a stopwatch just keeps counting up.
  const hot = game.type === 'countdown' && clock.stage === 'running' && clock.remainingMs <= HOT_MS;
  const showGo = state.phase === 'playing' && clock.stage === 'running' && now - state.goAt < GO_VISIBLE_MS;

  return (
    <div className="pointer-events-none absolute inset-0">
      {tv && song && <SongPlayer song={song} state={clock.stage === 'running' ? 'playing' : clock.stage === 'timeup' ? 'stopped' : 'paused'} />}

      <div className={cn('absolute inset-x-0 top-0 flex items-start', tv ? 'justify-center p-[2.2vmin]' : 'justify-end p-2')}>
        <TimerPill ms={shownMs} hot={hot} tv={tv} className={tv ? undefined : 'text-2xl'} />
      </div>
      {/* A phone names the game above its card, in Happening now. */}
      {tv && (
        <p className="absolute start-0 top-0 m-[2.6vmin] max-w-[32%] truncate rounded-full border-[0.45vmin] border-ink bg-gold px-[2.4vmin] py-[1.2vmin] font-display text-[3.6vmin] leading-none shadow-[0_0.7vmin_0_0_var(--color-ink)]">
          {game.name}
        </p>
      )}

      <FinishBoard state={state} game={game} show={show} tv={tv} />
      {state.word && <SharedWordCard word={state.word} counting={clock.stage === 'countdown'} tv={tv} />}

      <div className="absolute inset-0 flex items-center justify-center">
        <AnimatePresence>
          {clock.stage === 'countdown' && <Countdown key={clock.count} label={String(clock.count)} tv={tv} />}
          {showGo && <Countdown key="go" label={t.stage.playing.go} tv={tv} go />}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {clock.stage === 'paused' && (
          <motion.div
            key="paused"
            className="absolute inset-0 flex items-center justify-center bg-ink/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.p
              className={cn(
                'flex items-center rounded-full border-ink bg-cream font-display leading-none',
                tv
                  ? 'gap-[2vmin] border-[0.7vmin] px-[6vmin] py-[2.5vmin] text-[12vmin] shadow-[0_1.4vmin_0_0_var(--color-ink)]'
                  : 'gap-2 border-[3px] px-6 py-3 text-4xl shadow-hard',
              )}
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 14 }}
            >
              <Pause className={tv ? 'size-[10vmin]' : 'size-9'} strokeWidth={3} fill="currentColor" />
              {t.stage.playing.paused}
            </motion.p>
          </motion.div>
        )}
        {clock.stage === 'timeup' && (
          <motion.div
            key="timeup"
            className="absolute inset-0 flex items-center justify-center"
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: -6 }}
            transition={{ type: 'spring', stiffness: 300, damping: 12 }}
          >
            <div className={cn('relative flex items-center justify-center', tv ? 'h-[62vmin] w-[112vmin]' : 'h-44 w-[19rem]')}>
              <div className="absolute inset-0 bg-ink" style={{ clipPath: SPLAT_SHAPE }} />
              <div className={cn('absolute bg-cranberry', tv ? 'inset-[1.4vmin]' : 'inset-1.5')} style={{ clipPath: SPLAT_SHAPE }} />
              <p className={cn('relative text-center font-display leading-[0.9] whitespace-pre-line text-gold ink-outline', tv ? 'text-[17vmin]' : 'text-5xl')}>
                {t.stage.playing.timeUp}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PlayingView({ state, show, tv, game }: GameViewProps<PlayState>) {
  const rosters = useMemo(() => lineup(show, game), [show, game]);
  const cast = useMemo(() => castFromRosters(rosters), [rosters]);
  return (
    <div className={cn('overflow-hidden', tv ? 'absolute inset-0' : 'relative min-h-64 rounded-[1.75rem] border-[3px] border-ink shadow-hard backdrop-sky')}>
      {tv ? (
        <Scene scene={game.scene} cast={cast} getClock={() => liveClock(state, serverNow())} className="absolute inset-0" />
      ) : (
        <PhoneLineup rosters={rosters} className="relative pt-14 pb-14" />
      )}
      <PlayOverlay state={state} game={game} show={show} tv={tv} />
    </div>
  );
}
