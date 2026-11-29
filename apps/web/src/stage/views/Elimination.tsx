import { gameSong, potatoClock, type Game, type Team } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useServerNow } from '../../api/live.ts';
import { lineup, type Roster, type Show } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { textOn } from '../../lib/color.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { cn } from '../../ui/cn.ts';
import { Character } from '../Character.tsx';
import type { Mood } from '../moods.ts';
import { SongPlayer } from '../SongPlayer.tsx';
import type { GameViewProps, StateOf } from '../Stage.tsx';

type Outs = StateOf<'potato' | 'action'>['outs'];

/** Each team's players, split into who is still in and who is out, and the winner once one team is left. */
function standing(show: Show, game: Game, outs: Outs) {
  const out = new Set<string>(outs.map((o) => o.playerId));
  const teams = lineup(show, game).map((roster: Roster) => ({
    ...roster,
    still: roster.players.filter((p) => !out.has(p.id)),
    gone: roster.players.filter((p) => out.has(p.id)),
  }));
  const left = teams.filter((t) => t.still.length > 0);
  return { teams, winner: left.length === 1 ? left[0]!.team : null };
}

/**
 * The elimination games' screen: the game and its status up top, the game's own moment in the
 * middle (or the winner, once one team is left), and every team with its players along the
 * bottom, the ones who are out greyed and sulking. Phones get the same story, smaller.
 */
function EliminationStage({
  tv,
  game,
  show,
  outs,
  label,
  status,
  hot,
  mood,
  children,
}: {
  tv: boolean;
  game: Game;
  show: Show;
  outs: Outs;
  label: string;
  status: string;
  /** Status in red rather than green: the music stopped. */
  hot: boolean;
  /** How the players who are still in look. */
  mood: Mood;
  children: ReactNode;
}) {
  const t = useT();
  const { teams, winner } = standing(show, game, outs);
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
          {game.emoji} {game.name} · {label}
        </p>
        <p
          className={cn(
            'shrink-0 rounded-full border-ink font-display leading-none',
            hot ? 'bg-cranberry text-white' : 'bg-leaf',
            tv ? 'border-[0.45vmin] px-[2.4vmin] py-[1.2vmin] text-[3.6vmin]' : 'border-2 px-2.5 py-1.5 text-sm',
          )}
        >
          {status}
        </p>
      </div>

      <div className={cn('flex w-full items-center justify-center', tv ? 'min-h-0 flex-1' : 'min-h-36')}>
        <AnimatePresence mode="wait">
          {winner ? (
            <motion.p
              key="winner"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={cn('text-center font-display leading-tight text-gold ink-outline', tv ? 'text-[10vmin]' : 'text-3xl')}
            >
              🏆 {t.stage.elimination.lastStanding(`${winner.emoji} ${winner.name}`)}
            </motion.p>
          ) : (
            children
          )}
        </AnimatePresence>
      </div>

      <div
        className={cn('grid w-full', tv ? 'gap-[2vmin]' : 'gap-2')}
        style={{ gridTemplateColumns: tv ? `repeat(${Math.min(teams.length, 4)}, minmax(0, 1fr))` : undefined }}
      >
        {teams.map(({ team, players, still, gone }) => (
          <TeamCard key={team.id} team={team} total={players.length} still={still} gone={gone} tv={tv} mood={mood} />
        ))}
      </div>
    </div>
  );
}

function TeamCard({
  team,
  total,
  still,
  gone,
  tv,
  mood,
}: {
  team: Team;
  total: number;
  still: Roster['players'];
  gone: Roster['players'];
  tv: boolean;
  mood: Mood;
}) {
  const t = useT();
  const out = still.length === 0;
  return (
    <div
      className={cn(
        'relative flex flex-col items-center border-ink bg-cream transition-opacity',
        tv ? 'gap-[1vmin] rounded-[3vmin] border-[0.5vmin] p-[1.5vmin] shadow-[0_0.8vmin_0_0_var(--color-ink)]' : 'gap-1.5 rounded-2xl border-[3px] p-2',
        out && 'opacity-60',
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span
          className={cn(
            'truncate rounded-full border-ink font-display leading-none',
            tv ? 'border-[0.4vmin] px-[1.6vmin] py-[0.7vmin] text-[3vmin]' : 'border-2 px-2 py-1 text-sm',
          )}
          style={{ background: team.color, color: textOn(team.color) }}
        >
          {team.emoji} {team.name}
        </span>
        <span className={cn('shrink-0 font-display tabular-nums', tv ? 'text-[2.8vmin]' : 'text-sm')}>
          {out ? t.stage.elimination.out : t.stage.elimination.stillIn(still.length, total)}
        </span>
      </div>
      {tv ? (
        <div className="flex flex-wrap items-end justify-center">
          {[...still, ...gone].map((player, i) => {
            const isOut = i >= still.length;
            return (
              <div
                key={player.id}
                className={cn('transition-[filter,opacity]', isOut && 'opacity-45 grayscale')}
                style={{ marginInlineStart: i === 0 ? 0 : '-1.6vmin' }}
              >
                <Character player={player} color={team.color} mood={isOut ? 'sad' : mood} size={6} unit="vmin" delay={i * 0.17} />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-1">
          {[...still, ...gone].map((player, i) => (
            <span key={player.id} className={cn(i >= still.length && 'opacity-35 grayscale')}>
              <Avatar player={player} color={team.color} size="2rem" />
            </span>
          ))}
        </div>
      )}
      {out && (
        <span
          className={cn(
            'pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-xl border-cranberry font-display text-cranberry',
            tv ? 'border-[0.6vmin] px-[2vmin] text-[6vmin]' : 'border-[3px] px-2 text-2xl',
          )}
        >
          {t.stage.elimination.outStamp}
        </span>
      )}
    </div>
  );
}

/** Hot potato: the game's own badge dancing while the music plays, STOP when it stops. */
export function PotatoView({ state, show, tv, game }: GameViewProps<StateOf<'potato'>>) {
  const t = useT();
  // No whistle and no slow fade: the screen must not tell anyone the music stopped before their own ears do.
  const music = potatoClock(state, useServerNow(100)).stage === 'music';
  const song = gameSong(game, show.settings);
  return (
    <>
      {/* Paused, not stopped, between rounds: a resume picks the song up where it left off. */}
      {tv && song && <SongPlayer song={song} state={music ? 'playing' : 'paused'} />}
      <EliminationStage
        tv={tv}
        game={game}
        show={show}
        outs={state.outs}
        label={t.stage.elimination.round(state.round + 1)}
        status={music ? `🎵 ${t.stage.elimination.musicOn}` : `🛑 ${t.stage.elimination.musicStopped}`}
        hot={!music}
        mood={music ? 'cheer' : 'happy'}
      >
        {music ? (
          <motion.div
            key="music"
            className="flex flex-col items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
          >
            <motion.span
              aria-hidden
              className={cn('leading-none drop-shadow-[0_0.6vmin_0_var(--color-ink)]', tv ? 'text-[24vmin]' : 'text-7xl')}
              animate={{ y: ['0%', '-28%', '0%'], rotate: [-14, 14, -14] }}
              transition={{ duration: 0.5, repeat: Infinity, ease: 'easeInOut' }}
            >
              {game.emoji}
            </motion.span>
            <p className={cn('text-center font-display text-cream ink-outline', tv ? 'text-[7vmin]' : 'text-2xl')}>{game.name}</p>
          </motion.div>
        ) : (
          <motion.div
            key="stop"
            className="flex flex-col items-center"
            initial={{ scale: 1.2 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            exit={{ opacity: 0 }}
          >
            <p className={cn('font-display leading-none text-cranberry ink-outline', tv ? 'text-[20vmin]' : 'text-6xl')}>{t.stage.elimination.stop}</p>
            <p className={cn('font-display text-cream ink-outline', tv ? 'text-[6vmin]' : 'text-xl')}>{t.stage.elimination.whosStillIn}</p>
          </motion.div>
        )}
      </EliminationStage>
    </>
  );
}

/**
 * Random action's song stays under the voice: half volume while the game runs, and lower still while
 * an action is read out. The clips are evened out on the server to a little louder than a song.
 */
const ACTION_MUSIC = { playing: 0.5, speaking: 0.2 };

/**
 * Reads each new action out loud on the TV, since the players are busy and not watching the screen:
 * its voice clip, or the browser's own voice while the clip is still being made. A new action cuts
 * the last one off. Says whether it is speaking, so the music can dip under it.
 */
function useAnnouncer(action: string | null, round: number, clip: string | undefined, enabled: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);
  const shown = useRef(round);
  // Read when the round changes; a clip arriving later for the same round must not replay or cut it off.
  const latest = useRef({ action, clip });
  latest.current = { action, clip };

  useEffect(() => {
    const isNew = round > shown.current;
    shown.current = round;
    const { action: text, clip: url } = latest.current;
    if (!enabled || !isNew || !text) return;
    setSpeaking(true);
    const done = () => setSpeaking(false);
    if (url) {
      const audio = new Audio(url);
      audio.onended = done;
      audio.onerror = done;
      audio.play().catch(done);
      return () => {
        audio.pause();
        done();
      };
    }
    if (!('speechSynthesis' in window)) return done();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = done;
    utterance.onerror = done;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
    return () => {
      speechSynthesis.cancel();
      done();
    };
  }, [enabled, round]);

  return speaking;
}

/**
 * Random action: the action the host just drew, flipping in big. A repeat of the same action still
 * flips in, keyed by round, so the room sees that a new one came up.
 */
export function ActionView({ state, show, tv, game }: GameViewProps<StateOf<'action'>>) {
  const t = useT();
  const speaking = useAnnouncer(state.action, state.round, state.action ? game.speech[state.action] : undefined, tv);
  const song = gameSong(game, show.settings);
  // The song plays from the first action until one team is left, and dips while an action is read out.
  const going = state.action !== null && standing(show, game, state.outs).winner === null;
  return (
    <>
      {tv && song && <SongPlayer song={song} state={going ? 'playing' : 'paused'} volume={speaking ? ACTION_MUSIC.speaking : ACTION_MUSIC.playing} />}
      <EliminationStage
        tv={tv}
        game={game}
        show={show}
        outs={state.outs}
        label={state.round === 0 ? t.stage.elimination.getReady : t.stage.elimination.action(state.round)}
        status={`🎲 ${t.stage.elimination.randomAction}`}
        hot={false}
        mood={state.action ? 'cheer' : 'happy'}
      >
        {state.action === null ? (
          <motion.p
            key="ready"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn('text-center font-display text-cream ink-outline', tv ? 'text-[8vmin]' : 'text-2xl')}
          >
            🎲 {t.stage.elimination.getReadyFirstAction}
          </motion.p>
        ) : (
          <motion.div
            key={state.round}
            initial={{ rotateX: 90, scale: 0.6, opacity: 0 }}
            animate={{ rotateX: 0, scale: 1, opacity: 1 }}
            exit={{ rotateX: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 15 }}
            className={cn(
              'max-w-full border-ink bg-cream text-center font-display leading-[1.05] break-words text-ink',
              tv
                ? 'rounded-[5vmin] border-[0.8vmin] px-[6vmin] py-[3.5vmin] shadow-[0_1.6vmin_0_0_var(--color-ink)]'
                : 'rounded-3xl border-[3px] px-5 py-3 shadow-hard',
              tv ? (state.action.length > 18 ? 'text-[10vmin]' : 'text-[16vmin]') : 'text-3xl',
            )}
            style={{ transformPerspective: 900 }}
          >
            {state.action}
          </motion.div>
        )}
      </EliminationStage>
    </>
  );
}
