import { gameSong, turnClock, type Player, type ReactionKind, type Song } from '@playgiving/shared';
import { AnimatePresence, motion, useAnimate } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useServerNow } from '../../api/live.ts';
import { lineup } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { sounds } from '../../lib/audio.ts';
import { textOn } from '../../lib/color.ts';
import { cn } from '../../ui/cn.ts';
import { TimerPill } from '../../ui/TimerPill.tsx';
import { HeadCanvas } from '../HeadCanvas.tsx';
import { prefetchHeads } from '../heads.ts';
import { SongPlayer } from '../SongPlayer.tsx';
import { MatchView } from './Match.tsx';
import { TurnStrip } from './TurnStrip.tsx';
import { TeamTurnView } from './TeamTurn.tsx';
import type { GameViewProps, StateOf } from '../Stage.tsx';

type TurnState = StateOf<'turn'>;

/**
 * A Guess the word turn. The TV shows the word big for the team's clue-givers (the guesser faces
 * away). Phones never show it, since the guesser's own phone would give it away.
 */
export function TurnView(props: GameViewProps<TurnState>) {
  const song = gameSong(props.game, props.show.settings);
  return (
    <>
      {props.tv && song && <TurnSong song={song} state={props.state} />}
      {props.game.type === 'roundrobin' ? <MatchView {...props} /> : props.game.type === 'guess' ? <GuessView {...props} /> : <TeamTurnView {...props} />}
    </>
  );
}

/** The song plays while a turn's clock runs, holds while it waits or pauses, and starts over after time's up. */
function TurnSong({ song, state }: { song: Song; state: TurnState }) {
  const stage = turnClock(state, useServerNow(250)).stage;
  return <SongPlayer song={song} state={stage === 'running' ? 'playing' : stage === 'timeup' ? 'stopped' : 'paused'} />;
}

function GuessView({ state, show, tv, game }: GameViewProps<TurnState>) {
  const t = useT();
  const now = useServerNow(100);
  const clock = turnClock(state, now);
  const teamId = state.rounds[state.index]![0]!;
  const team = show.teamById.get(teamId);
  const players = lineup(show, game).find((r) => r.team.id === teamId)?.players ?? [];
  const timeup = clock.stage === 'timeup';
  const shownMs = clock.stage === 'draw' ? 0 : timeup ? clock.durationMs : clock.elapsedMs;

  // The TV cheers a fresh word and blows the whistle when a team runs out of time.
  const lastWord = useRef(state.word);
  const wasUp = useRef(timeup);
  useEffect(() => {
    if (tv && state.word && state.word !== lastWord.current) sounds.go();
    if (tv && timeup && !wasUp.current) sounds.whistle();
    lastWord.current = state.word;
    wasUp.current = timeup;
  }, [tv, state.word, timeup]);

  if (!team) return null;
  const color = team.color;

  return (
    <div
      className={cn(
        'flex flex-col items-center',
        tv ? 'absolute inset-0 gap-[2.4vmin] p-[3vmin]' : 'relative gap-3 overflow-hidden rounded-[1.75rem] border-[3px] border-ink bg-cream p-3 shadow-hard',
      )}
    >
      <div className={cn('flex w-full items-center justify-between', tv ? 'gap-[2vmin]' : 'gap-2')}>
        <p
          className={cn(
            'truncate rounded-full border-ink bg-gold font-display leading-none',
            tv ? 'border-[0.45vmin] px-[2.4vmin] py-[1.2vmin] text-[3.6vmin] shadow-[0_0.7vmin_0_0_var(--color-ink)]' : 'border-2 px-2.5 py-1.5 text-sm',
          )}
        >
          🗣️ {game.name}
        </p>
        <TimerPill ms={shownMs} hot={timeup} tv={tv} className={tv ? undefined : 'text-xl'} />
      </div>

      <motion.div
        key={teamId}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        className={cn(
          'flex items-center border-ink font-display leading-none',
          tv
            ? 'gap-[2vmin] rounded-full border-[0.55vmin] px-[4vmin] py-[1.4vmin] text-[6vmin] shadow-[0_1vmin_0_0_var(--color-ink)]'
            : 'gap-2 rounded-full border-[3px] px-4 py-2 text-2xl shadow-hard-sm',
        )}
        style={{ background: color, color: textOn(color) }}
      >
        <span aria-hidden>{team.emoji}</span>
        {t.stage.turn.teamTurn(team.name)}
      </motion.div>

      {tv && players.length > 0 && (
        <div className="flex items-center justify-center gap-[1.5vmin]">
          {players.slice(0, 8).map((player, i, shown) => (
            <ChangingFace key={player.id} player={player} color={color} timeup={timeup} size={shown.length <= 4 ? 16 : shown.length <= 6 ? 13 : 11} order={i} />
          ))}
        </div>
      )}

      <div className={cn('flex w-full flex-1 items-center justify-center', tv ? 'min-h-0' : 'min-h-40')}>
        <AnimatePresence mode="wait">
          {state.word === null ? (
            <motion.div
              key="waiting"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              className={cn('text-center font-display text-cream ink-outline', tv ? 'text-[7vmin] leading-tight' : 'text-2xl')}
            >
              🙈 {t.stage.turn.guesserTurnAway}
              <p className={cn('font-sans font-semibold ink-outline-thin', tv ? 'mt-[1.5vmin] text-[3.4vmin]' : 'mt-1 text-base')}>
                {t.stage.turn.hostDrawingWord}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key={tv ? state.word : 'hidden'}
              initial={{ rotateX: 90, scale: 0.7, opacity: 0 }}
              animate={{ rotateX: 0, scale: 1, opacity: 1 }}
              exit={{ rotateX: -90, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 16 }}
              className={cn(
                'flex max-w-full flex-col items-center justify-center border-ink bg-cream text-center font-display text-ink',
                tv
                  ? 'min-w-[60vmin] gap-[1.5vmin] rounded-[5vmin] border-[0.8vmin] px-[6vmin] py-[4vmin] shadow-[0_1.6vmin_0_0_var(--color-ink)]'
                  : 'gap-1 rounded-3xl border-[3px] px-5 py-4 shadow-hard',
              )}
              style={{ transformPerspective: 900 }}
            >
              {tv ? (
                <>
                  <span className="font-sans text-[3vmin] font-bold tracking-wide text-ink-soft uppercase">
                    {timeup ? t.stage.turn.timeUpWordWas : t.stage.turn.wordIs}
                  </span>
                  <span className={cn('leading-[1.05] break-words', state.word.length > 18 ? 'text-[9vmin]' : 'text-[14vmin]')}>{state.word}</span>
                </>
              ) : (
                <>
                  <span className="text-4xl" aria-hidden>
                    🤫
                  </span>
                  <span className="text-xl">{timeup ? t.stage.turn.timeUp : t.stage.turn.wordOnTv}</span>
                  <span className="font-sans text-sm font-semibold text-ink-soft">{t.stage.turn.phonesNeverShow}</span>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <TurnStrip state={state} game={game} show={show} tv={tv} />
    </div>
  );
}

/** The faces a clue-giver pulls while the clock runs, and once time is up. Faces the player has not drawn are skipped. */
const CLUE_FACES: ReactionKind[] = ['laugh', 'shock', 'cheer', 'taunt', 'love', 'dance', 'flex'];
const TIMEUP_FACES: ReactionKind[] = ['sad', 'cry'];
const FACE_MS = 2400;

function facesOf(player: Player, timeup: boolean): (string | null)[] {
  const avatar = player.avatarUrl ?? player.photoUrl;
  const drawn = (timeup ? TIMEUP_FACES : CLUE_FACES).flatMap((kind) => player.reactionFaces[kind] ?? []);
  if (timeup) return drawn.length > 0 ? drawn : [avatar];
  return [avatar, ...drawn];
}

/**
 * A clue-giver's head, with no body, bobbing and switching expressions every few seconds. Each
 * face starts at its own spot and time, so the row never changes in lockstep.
 */
function ChangingFace({ player, color, timeup, size, order }: { player: Player; color: string; timeup: boolean; size: number; order: number }) {
  const faces = facesOf(player, timeup);
  const [step, setStep] = useState(order);
  const [cutout, setCutout] = useState(true);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const side = `${cutout ? size : size * 0.8}vmin`;

  // Load the time's-up faces too, so the switch is instant when the clock runs out.
  useEffect(() => prefetchHeads([...facesOf(player, false), ...facesOf(player, true)]), [player]);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(
      () => {
        setStep((n) => n + 1);
        timer = setInterval(() => setStep((n) => n + 1), FACE_MS);
      },
      (order * 370) % FACE_MS,
    );
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [order]);

  return (
    <motion.div
      className="flex items-center justify-center"
      style={{ width: `${size}vmin`, height: `${size}vmin` }}
      animate={{ y: ['0vmin', '-0.8vmin', '0vmin'], rotate: [-4, 4, -4] }}
      transition={{ duration: 1.8 + (order % 3) * 0.25, delay: order * 0.17, repeat: Infinity, ease: 'easeInOut' }}
    >
      <div ref={scope}>
        <HeadCanvas
          url={faces[step % faces.length]!}
          name={player.name}
          color={color}
          onBaked={(head) => {
            setCutout(head.cutout);
            void animate(scope.current, { scale: [0.85, 1.1, 1] }, { duration: 0.35 });
          }}
          className="block"
          style={{ width: side, height: side }}
        />
      </div>
    </motion.div>
  );
}
