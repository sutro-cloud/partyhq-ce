import {
  GAME_TYPE_INFO,
  formatClock,
  liveClock,
  rankingForGame,
  suggestedRanks,
  turnClock,
  type Game,
  type LiveCommand,
  type LivePhase,
  type LiveState,
  type Team,
  type GameType,
} from '@playgiving/shared';
import { Check, Circle, Equal, Flag, Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Smartphone, Trophy, Tv, Undo2, Users } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FC } from 'react';
import { applySnapshot, useLive, useServerNow } from '../../api/live.ts';
import { useApi, useShow, useSuperCelebrations, type Show } from '../../api/queries.ts';
import { castNames } from '../../stage/SuperCelebrationTakeover.tsx';
import { fromRanks, toRanks, type Placement } from '../../lib/ranking.ts';
import { checkpointNotes, finishes, timerMs } from '../../stage/gameClock.ts';
import type { StateOf } from '../../stage/Stage.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { LineupPicker, lineupSummary } from './Lineup.tsx';
import { ActionControls, PotatoControls } from './EliminationControls.tsx';
import { PlaceMark } from '../../stage/Standings.tsx';
import { textOn } from '../../lib/color.ts';
import { TeamBadge } from '../../ui/Avatar.tsx';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Chip, Panel } from '../../ui/Panel.tsx';

type RemoteProps<S extends LiveState = LiveState> = {
  state: S;
  show: Show;
  send: (command: LiveCommand) => void;
  busy: boolean;
};

const PHASES: Record<LivePhase, { label: string; emoji: string }> = {
  lobby: { label: 'Lobby', emoji: '🛋️' },
  overview: { label: 'Overview', emoji: '📋' },
  playing: { label: 'Playing', emoji: '🎮' },
  paused: { label: 'Paused', emoji: '⏸️' },
  turn: { label: 'Turns', emoji: '👤' },
  potato: { label: 'Hot potato', emoji: '🥔' },
  action: { label: 'Random action', emoji: '🎲' },
  results: { label: 'Results', emoji: '🥁' },
  podium: { label: 'Podium', emoji: '🏆' },
  tour: { label: 'How to play', emoji: '📱' },
};

/** What a turn is called, by game type: a word to guess, a match, or a team's go. */
const TURN_PHASES: Record<GameType, { label: string; emoji: string }> = {
  countdown: PHASES.turn,
  stopwatch: PHASES.turn,
  guess: { label: 'Guessing', emoji: '🗣️' },
  roundrobin: { label: 'Match', emoji: '🤼' },
  hotpotato: PHASES.potato,
  randomaction: PHASES.action,
};

/** The podium reveals the winner to the whole room, so it always asks first. */
function PodiumButton({ show, send, busy, label }: Pick<RemoteProps, 'show' | 'send' | 'busy'> & { label: string }) {
  const [sheet, ask] = useConfirm();
  const open = show.games.filter((g) => !g.completed).length;
  return (
    <>
      <Button
        variant="gold"
        disabled={busy || show.teams.length === 0}
        onClick={() =>
          ask({
            title: 'Show the podium?',
            body: (
              <>
                Every screen will show the final standings and the winning team.
                {open > 0 && (
                  <strong className="mt-2 block text-cranberry">
                    {open} game{open === 1 ? ' is' : 's are'} not completed yet.
                  </strong>
                )}
              </>
            ),
            confirm: 'Show it',
            variant: 'gold',
            onConfirm: () => send({ type: 'podium' }),
          })
        }
      >
        <Trophy className="size-5" strokeWidth={2.75} />
        {label}
      </Button>
      {sheet}
    </>
  );
}

function LobbyControls({ show, send, busy }: RemoteProps<StateOf<'lobby'>>) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">Pick a game below to put its overview on the TV.</p>
      <Button variant="sky" block disabled={busy} onClick={() => send({ type: 'tour' })}>
        <Smartphone className="size-5" strokeWidth={2.75} />
        Show how to use the app
      </Button>
      <PodiumButton show={show} send={send} busy={busy} label="Show the podium" />
    </div>
  );
}

const SEEK_SEC = 10;

/** Drives the explainer video on the TV; the remote only says what it wants, the TV's player does it. */
function VideoControls({ state, show, send, busy }: RemoteProps<StateOf<'overview'>>) {
  const { playing, fullscreen } = state.video;
  // An Instagram video plays in Instagram's own player until the server has downloaded it, and that player has no remote control.
  const video = show.gameById.get(state.gameId)?.video;
  const remote = video?.kind !== 'instagram';
  return (
    <div className="flex flex-col gap-2.5 rounded-3xl border-[3px] border-ink bg-oat p-3">
      <p className="font-display text-lg leading-none text-ink-soft">Video on the TV</p>
      {video?.kind === 'instagram' && (
        <p className="text-sm font-semibold text-ink-soft">
          {video.download.status === 'downloading'
            ? 'Downloading this Instagram video so you can control it from here. Until it finishes, click play on the TV.'
            : "This Instagram video couldn't be downloaded, so click play on the TV. The game's editor says why."}
        </p>
      )}
      {remote && (
        <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2">
          <Button variant="plain" className="min-w-0 px-2" disabled={busy} aria-label={`Back ${SEEK_SEC} seconds`} onClick={() => send({ type: 'video', seekBySec: -SEEK_SEC })}>
            <RotateCcw className="size-5" strokeWidth={3} />
            {SEEK_SEC}s
          </Button>
          <Button variant={playing ? 'gold' : 'go'} className="min-w-0 px-2" disabled={busy} onClick={() => send({ type: 'video', playing: !playing })}>
            {playing ? <Pause className="size-6" strokeWidth={3} fill="currentColor" /> : <Play className="size-6" strokeWidth={3} fill="currentColor" />}
            {playing ? 'Pause' : 'Play'}
          </Button>
          <Button variant="plain" className="min-w-0 px-2" disabled={busy} aria-label={`Forward ${SEEK_SEC} seconds`} onClick={() => send({ type: 'video', seekBySec: SEEK_SEC })}>
            {SEEK_SEC}s
            <RotateCw className="size-5" strokeWidth={3} />
          </Button>
        </div>
      )}
      <Button variant="plain" block disabled={busy} onClick={() => send({ type: 'video', fullscreen: !fullscreen })}>
        {fullscreen ? <Minimize className="size-5" strokeWidth={3} /> : <Maximize className="size-5" strokeWidth={3} />}
        {fullscreen ? 'Exit full screen' : 'Full screen'}
      </Button>
    </div>
  );
}

function OverviewControls(props: RemoteProps<StateOf<'overview'>>) {
  const { state, show, send, busy } = props;
  const game = show.gameById.get(state.gameId);
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {game?.video && <VideoControls {...props} />}
      {game && (
        <>
          <Button variant="sky" block onClick={() => setPicking(true)}>
            <Users className="size-5" strokeWidth={2.75} />
            Who's playing: {lineupSummary(game)}
          </Button>
          <Sheet open={picking} onClose={() => setPicking(false)} title={`Who plays ${game.name}`}>
            <LineupPicker key={JSON.stringify(game.participants)} game={game} show={show} onSaved={() => setPicking(false)} />
          </Sheet>
        </>
      )}
      <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'start' })}>
        <Play className="size-7" strokeWidth={3} fill="currentColor" />
        Start the game
      </Button>
      <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
        Back to lobby
      </Button>
    </div>
  );
}

function PlayControls({ state, show, send, busy }: RemoteProps<StateOf<'playing' | 'paused'>>) {
  const clock = liveClock(state, useServerNow(200));
  const game = show.gameById.get(state.gameId);
  const over = clock.stage === 'timeup';
  const counting = clock.stage === 'countdown';
  // Only a countdown counts down; the others count up to their time limit.
  const info = game && game.type !== 'countdown' ? GAME_TYPE_INFO[game.type] : null;
  const time = game ? formatClock(timerMs(game, state, clock)) : '';
  const readout = counting ? `Starting in ${clock.count}…` : over ? "Time's up!" : time;
  return (
    <div className="flex flex-col gap-3">
      <div className="text-center">
        <p className={cn('font-display text-6xl tabular-nums', over && 'text-cranberry')}>{readout}</p>
        {game && !counting && !over && (
          <p className="font-semibold text-ink-soft">
            {info ? `${info.emoji} ${info.label} · ends at ${formatClock(clock.durationMs)}` : `${GAME_TYPE_INFO.countdown.emoji} Countdown`}
          </p>
        )}
      </div>
      {!over && (
        <div className="h-4 overflow-hidden rounded-full border-[2.5px] border-ink bg-oat">
          <div className="h-full bg-pumpkin" style={{ width: `${(counting ? 0 : clock.progress) * 100}%` }} />
        </div>
      )}
      {state.word && <SharedWord word={state.word} busy={busy || over} onRedraw={() => send({ type: 'redraw' })} />}
      {game && <Checkpoints game={game} state={state} show={show} send={send} busy={busy} waiting={counting} />}
      <div className="grid grid-cols-2 gap-3">
        {state.phase === 'paused' ? (
          <Button variant="go" size="lg" disabled={busy} onClick={() => send({ type: 'resume' })}>
            <Play className="size-6" strokeWidth={3} fill="currentColor" />
            Resume
          </Button>
        ) : (
          <Button variant="gold" size="lg" disabled={busy || over} onClick={() => send({ type: 'pause' })}>
            <Pause className="size-6" strokeWidth={3} fill="currentColor" />
            Pause
          </Button>
        )}
        <Button variant={over ? 'go' : 'danger'} size="lg" disabled={busy} onClick={() => send({ type: 'finish' })}>
          <Flag className="size-6" strokeWidth={3} />
          {over ? 'Results' : 'Finish'}
        </Button>
      </div>
    </div>
  );
}

/** Guess the word with every team at once: the one word on the TV, and a confirmed re-draw. */
function SharedWord({ word, busy, onRedraw }: { word: string; busy: boolean; onRedraw: () => void }) {
  const [sheet, ask] = useConfirm();
  return (
    <div className="flex items-center gap-3 rounded-3xl border-[3px] border-ink bg-paper px-3 py-2">
      <div className="min-w-0 flex-1">
        <span className="text-sm font-bold tracking-wide text-ink-soft uppercase">The word on the TV</span>
        <p className="font-display text-3xl leading-tight break-words">{word}</p>
      </div>
      <Button
        variant="plain"
        size="sm"
        disabled={busy}
        onClick={() => ask({ title: 'Re-draw the word?', body: 'Every team gets a new word. The clock keeps running.', confirm: 'Re-draw', variant: 'gold', onConfirm: onRedraw })}
      >
        <RotateCcw className="size-4" strokeWidth={3} />
        Re-draw
      </Button>
      {sheet}
    </div>
  );
}

/**
 * One button per team in the game: tap it the moment the team finishes. The finish time is game
 * time (pauses do not count), and the place it earns follows the game's rule. Tapping a finished
 * team again undoes it. Once every team has finished, the show moves to results by itself.
 */
function Checkpoints({
  game,
  state,
  show,
  send,
  busy,
  waiting,
}: {
  game: Game;
  state: StateOf<'playing' | 'paused'>;
  show: Show;
  send: RemoteProps['send'];
  busy: boolean;
  waiting: boolean;
}) {
  const { teams, finished } = finishes(show, game, state.checkpoints);
  const losing = game.ranking === 'first-loses';
  const guessing = game.type === 'guess';
  const prompt = guessing ? 'Who guessed it? Tap a team when it does.' : losing ? "Who's out? Tap a team when it drops out." : 'Who finished? Tap a team when it finishes.';
  const verb = guessing ? 'Guessed' : losing ? 'Out' : 'Finished';
  return (
    <div className="flex flex-col gap-2 rounded-3xl border-[3px] border-ink bg-oat p-3">
      <p className="font-display text-lg leading-none text-ink-soft">{prompt}</p>
      {teams.map((team) => {
        const done = finished.find((f) => f.team.id === team.id);
        return (
          <button
            key={team.id}
            type="button"
            disabled={busy || (waiting && !done)}
            onClick={() => send(done ? { type: 'uncheckpoint', teamId: team.id } : { type: 'checkpoint', teamId: team.id })}
            aria-label={done ? `Undo ${team.name}` : `${team.name} ${verb.toLowerCase()}`}
            className={cn(
              'flex min-h-14 items-center gap-2 rounded-2xl border-[3px] border-ink px-3 text-left font-display text-xl shadow-hard-sm active:translate-y-[2px] active:shadow-none disabled:opacity-50',
              done ? 'bg-paper' : '',
            )}
            style={done ? undefined : { background: team.color, color: textOn(team.color) }}
          >
            <span aria-hidden>{team.emoji}</span>
            <span className="min-w-0 flex-1 truncate">{team.name}</span>
            {done ? (
              <>
                <PlaceMark place={done.rank} className="text-2xl" />
                <span className="tabular-nums">{formatClock(done.atMs)}</span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-cream" title="Undo">
                  <Undo2 className="size-4" strokeWidth={3} />
                </span>
              </>
            ) : (
              <span className="rounded-full border-2 border-ink bg-cream px-3 py-0.5 text-base text-ink">{verb}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Guess the word, one team at a time: draw a word (which starts the team's stopwatch), then mark
 * it guessed or move on. The host sees the word to judge guesses; re-drawing and skipping ask
 * first, since both change a team's turn.
 */
/** Turn-based games: a round robin's matches, Guess the word's word drawing, or a timed game played one team at a time. */
function TurnControls(props: RemoteProps<StateOf<'turn'>>) {
  const type = props.show.gameById.get(props.state.gameId)?.type;
  if (type === 'roundrobin') return <MatchControls {...props} />;
  return type === 'guess' ? <GuessControls {...props} /> : <TeamTurnControls {...props} />;
}

/**
 * A countdown or stopwatch game played one team at a time: start the team's clock, then tap
 * Finished when they are done (their time is their checkpoint), or move on without a time.
 */
function TeamTurnControls({ state, show, send, busy }: RemoteProps<StateOf<'turn'>>) {
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const game = show.gameById.get(state.gameId);
  const team = show.teamById.get(state.rounds[state.index]![0]!);
  const name = team?.name ?? 'This team';
  const counting = game?.type === 'countdown';
  const idle = clock.stage === 'draw';
  const timeup = clock.stage === 'timeup';
  const readout = idle ? formatClock(counting ? clock.durationMs : 0) : timeup ? "Time's up!" : formatClock(counting ? clock.remainingMs : clock.elapsedMs);
  const last = state.index + 1 >= state.rounds.length;
  return (
    <div className="flex flex-col gap-3">
      {team && (
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border-[2.5px] border-ink px-3 py-1 font-display text-xl" style={{ background: team.color, color: textOn(team.color) }}>
            {team.emoji} {team.name}'s turn
          </span>
          <span className="font-semibold text-ink-soft">
            Team {state.index + 1} of {state.rounds.length}
          </span>
        </div>
      )}
      <p className={cn('text-center font-display text-6xl tabular-nums', timeup && 'text-cranberry')}>{readout}</p>
      {idle ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'startRound' })}>
          <Play className="size-7" strokeWidth={3} fill="currentColor" />
          Start {name}'s turn
        </Button>
      ) : timeup ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'nextTurn' })}>
          {last ? 'See the results' : 'Next team'}
        </Button>
      ) : (
        <>
          <Button variant="go" size="lg" block disabled={busy} onClick={() => team && send({ type: 'won', teamId: team.id })}>
            <Check className="size-7" strokeWidth={3.5} />
            Finished!
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            {state.timer.state === 'paused' ? (
              <Button variant="go" disabled={busy} onClick={() => send({ type: 'resume' })}>
                <Play className="size-5" strokeWidth={3} fill="currentColor" />
                Resume
              </Button>
            ) : (
              <Button variant="gold" disabled={busy} onClick={() => send({ type: 'pause' })}>
                <Pause className="size-5" strokeWidth={3} fill="currentColor" />
                Pause
              </Button>
            )}
            <Button
              variant="plain"
              disabled={busy}
              onClick={() =>
                ask({
                  title: `Skip ${name}?`,
                  body: `${name} gets no time for this game, and the turn passes on.`,
                  confirm: 'Skip',
                  variant: 'danger',
                  onConfirm: () => send({ type: 'nextTurn' }),
                })
              }
            >
              Skip team
            </Button>
          </div>
        </>
      )}
      <Button variant="danger" size="sm" disabled={busy} onClick={() => send({ type: 'finish' })}>
        <Flag className="size-4" strokeWidth={3} />
        End the game
      </Button>
      {sheet}
    </div>
  );
}

/**
 * A round robin match: start its stopwatch, then tap the team that won (their time breaks ties in
 * the final table). No winner, or time running out, moves on to the next match without a win.
 */
function MatchControls({ state, show, send, busy }: RemoteProps<StateOf<'turn'>>) {
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const teams = state.rounds[state.index]!.flatMap((id) => show.teamById.get(id) ?? []);
  const started = clock.stage !== 'draw';
  const timeup = clock.stage === 'timeup';
  const readout = !started ? 'Ready' : timeup ? "Time's up!" : formatClock(clock.elapsedMs);
  const last = state.index + 1 >= state.rounds.length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xl">
          Match {state.index + 1} of {state.rounds.length}
        </span>
        <span className="font-semibold text-ink-soft">⏱️ up to {formatClock(clock.durationMs)}</span>
      </div>
      <div className="flex items-center gap-2">
        {teams.map((team, i) => (
          <span key={team.id} className="contents">
            {i > 0 && <span className="font-display text-xl text-ink-soft">vs</span>}
            <span
              className="min-w-0 flex-1 truncate rounded-full border-[2.5px] border-ink px-3 py-1 text-center font-display text-lg"
              style={{ background: team.color, color: textOn(team.color) }}
            >
              {team.emoji} {team.name}
            </span>
          </span>
        ))}
      </div>
      <p className={cn('text-center font-display text-6xl tabular-nums', timeup && 'text-cranberry')}>{readout}</p>

      {!started ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'startRound' })}>
          <Play className="size-7" strokeWidth={3} fill="currentColor" />
          Start the match
        </Button>
      ) : (
        <>
          <p className="text-center font-semibold text-ink-soft">{timeup ? 'Did someone win at the buzzer? Tap them, or move on.' : 'Tap the team that won.'}</p>
          <div className="grid grid-cols-2 gap-2.5">
            {teams.map((team) => (
              <button
                key={team.id}
                type="button"
                disabled={busy}
                onClick={() => send({ type: 'won', teamId: team.id })}
                className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-3xl border-[3px] border-ink px-2 font-display text-xl leading-tight shadow-hard active:translate-y-[3px] active:shadow-none disabled:opacity-50"
                style={{ background: team.color, color: textOn(team.color) }}
              >
                <Trophy className="size-6" strokeWidth={2.75} />
                {team.name} won
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {timeup ? (
              <span />
            ) : state.timer.state === 'paused' ? (
              <Button variant="go" disabled={busy} onClick={() => send({ type: 'resume' })}>
                <Play className="size-5" strokeWidth={3} fill="currentColor" />
                Resume
              </Button>
            ) : (
              <Button variant="gold" disabled={busy} onClick={() => send({ type: 'pause' })}>
                <Pause className="size-5" strokeWidth={3} fill="currentColor" />
                Pause
              </Button>
            )}
            <Button
              variant="plain"
              disabled={busy}
              onClick={() =>
                ask({
                  title: 'No winner?',
                  body: 'This match ends without a win for either team.',
                  confirm: last ? 'No winner, see results' : 'No winner, next match',
                  variant: 'danger',
                  onConfirm: () => send({ type: 'nextTurn' }),
                })
              }
            >
              No winner
            </Button>
          </div>
        </>
      )}
      <Button variant="danger" size="sm" disabled={busy} onClick={() => send({ type: 'finish' })}>
        <Flag className="size-4" strokeWidth={3} />
        End the game
      </Button>
      {sheet}
    </div>
  );
}

function GuessControls({ state, show, send, busy }: RemoteProps<StateOf<'turn'>>) {
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const team = show.teamById.get(state.rounds[state.index]![0]!);
  const name = team?.name ?? 'This team';
  const drawing = clock.stage === 'draw';
  const timeup = clock.stage === 'timeup';
  const readout = drawing ? 'Ready' : timeup ? "Time's up!" : formatClock(clock.elapsedMs);
  return (
    <div className="flex flex-col gap-3">
      {team && (
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border-[2.5px] border-ink px-3 py-1 font-display text-xl" style={{ background: team.color, color: textOn(team.color) }}>
            {team.emoji} {team.name}'s turn
          </span>
          <span className="font-semibold text-ink-soft">
            Team {state.index + 1} of {state.rounds.length}
          </span>
        </div>
      )}
      <div className="text-center">
        <p className={cn('font-display text-6xl tabular-nums', timeup && 'text-cranberry')}>{readout}</p>
        {!drawing && !timeup && <p className="font-semibold text-ink-soft">⏱️ stops at {formatClock(clock.durationMs)}</p>}
      </div>
      <div className="flex min-h-20 flex-col items-center justify-center rounded-3xl border-[3px] border-ink bg-paper px-3 py-2 text-center">
        <span className="text-sm font-bold tracking-wide text-ink-soft uppercase">{state.word ? 'The word on the TV' : 'No word yet'}</span>
        {state.word && <span className="font-display text-3xl leading-tight break-words">{state.word}</span>}
      </div>

      {drawing ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'draw' })}>
          🎲 Draw a word
        </Button>
      ) : timeup ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'nextTurn' })}>
          {state.index + 1 < state.rounds.length ? 'Next team' : 'See the results'}
        </Button>
      ) : (
        <>
          <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'guessed' })}>
            <Check className="size-7" strokeWidth={3.5} />
            Guessed!
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="plain"
              disabled={busy}
              onClick={() =>
                ask({
                  title: 'Re-draw the word?',
                  body: `${name} gets a new word. Their stopwatch keeps running.`,
                  confirm: 'Re-draw',
                  variant: 'gold',
                  onConfirm: () => send({ type: 'redraw' }),
                })
              }
            >
              <RotateCcw className="size-5" strokeWidth={3} />
              Re-draw word
            </Button>
            {state.timer.state === 'paused' ? (
              <Button variant="go" disabled={busy} onClick={() => send({ type: 'resume' })}>
                <Play className="size-5" strokeWidth={3} fill="currentColor" />
                Resume
              </Button>
            ) : (
              <Button variant="gold" disabled={busy} onClick={() => send({ type: 'pause' })}>
                <Pause className="size-5" strokeWidth={3} fill="currentColor" />
                Pause
              </Button>
            )}
          </div>
          <Button
            variant="plain"
            disabled={busy}
            onClick={() =>
              ask({
                title: `Skip ${name}?`,
                body: `${name} gets no time for this game, and the turn passes on.`,
                confirm: 'Skip',
                variant: 'danger',
                onConfirm: () => send({ type: 'nextTurn' }),
              })
            }
          >
            Skip team
          </Button>
        </>
      )}
      <Button variant="danger" size="sm" disabled={busy} onClick={() => send({ type: 'finish' })}>
        <Flag className="size-4" strokeWidth={3} />
        End the game
      </Button>
      {sheet}
    </div>
  );
}

/** A team on the results screen, with its checkpoint time underneath to check the place against. */
function TeamWithNote({ team, note }: { team: Team; note: string | undefined }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
      <TeamBadge team={team} className="max-w-full min-w-0" />
      {note && <span className="pl-2 font-sans text-sm font-semibold whitespace-nowrap text-ink-soft tabular-nums">{note}</span>}
    </span>
  );
}

function RankEntry({
  teams,
  initial,
  notes,
  busy,
  onSave,
  onCancel,
}: {
  teams: Team[];
  initial: Placement[];
  /** Each team's checkpoint time, to check the order against. */
  notes: Map<string, string>;
  busy: boolean;
  onSave: (order: Placement[]) => void;
  onCancel?: () => void;
}) {
  const [order, setOrder] = useState(initial);
  const ranks = toRanks(order);
  const placed = new Set(order.map((p) => p.teamId));
  const waiting = teams.filter((team) => !placed.has(team.id));
  const teamById = new Map(teams.map((team) => [team.id, team]));

  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">{waiting.length > 0 ? 'Tap the teams in the order they finished.' : 'All set. Check the order, then save.'}</p>
      {order.length > 0 && (
        <ol className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {order.map((placement, i) => {
              const team = teamById.get(placement.teamId);
              if (!team) return null;
              return (
                <motion.li
                  layout
                  key={team.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-2 text-2xl"
                >
                  <PlaceMark place={ranks[i]!.rank} />
                  <TeamWithNote team={team} note={notes.get(team.id)} />
                  {i > 0 && (
                    <button
                      type="button"
                      aria-pressed={placement.tied}
                      onClick={() => setOrder(order.map((p, k) => (k === i ? { ...p, tied: !p.tied } : p)))}
                      className={cn(
                        'flex min-h-12 shrink-0 items-center gap-1 rounded-full border-[2.5px] border-ink px-3 font-display text-base leading-none',
                        placement.tied ? 'bg-grape text-white shadow-none' : 'bg-paper shadow-hard-sm',
                      )}
                    >
                      <Equal className="size-4" strokeWidth={3.5} />
                      Tie
                    </button>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
      {waiting.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          {waiting.map((team) => (
            <motion.button
              layout
              key={team.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setOrder([...order, { teamId: team.id, tied: false }])}
              className="flex min-h-16 items-center justify-center gap-1.5 rounded-2xl border-[3px] border-ink px-2 font-display text-xl leading-tight shadow-hard-sm active:translate-y-[2px] active:shadow-none"
              style={{ background: team.color, color: textOn(team.color) }}
            >
              <span className="flex min-w-0 flex-col items-center">
                <span className="flex max-w-full items-center gap-1.5">
                  <span aria-hidden>{team.emoji}</span>
                  <span className="truncate">{team.name}</span>
                </span>
                {notes.get(team.id) && <span className="font-sans text-sm font-semibold tabular-nums opacity-80">{notes.get(team.id)}</span>}
              </span>
            </motion.button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button variant="plain" size="sm" disabled={order.length === 0} onClick={() => setOrder(order.slice(0, -1))}>
          <Undo2 className="size-4" strokeWidth={3} />
          Undo
        </Button>
        {waiting.length > 1 && order.length > 0 && (
          <Button variant="plain" size="sm" onClick={() => setOrder([...order, ...waiting.map((team, k) => ({ teamId: team.id, tied: k > 0 }))])}>
            <Users className="size-4" strokeWidth={3} />
            The rest tie
          </Button>
        )}
        {onCancel && (
          <Button variant="plain" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      <Button variant="go" size="lg" block disabled={busy || waiting.length > 0} onClick={() => onSave(order)}>
        <Check className="size-6" strokeWidth={3.5} />
        Save results
      </Button>
    </div>
  );
}

function ResultsControls({ state, show, send, busy }: RemoteProps<StateOf<'results'>>) {
  const submit = useApi('submitResults');
  const [redoing, setRedoing] = useState(false);
  const ranking = rankingForGame(state.gameId, show.teams, show.results, show.settings.pointsByRank);
  const entering = redoing || ranking.length === 0;
  const game = show.gameById.get(state.gameId);
  // Only the teams that played get places; with no saved results yet, the checkpoints suggest them.
  const teams = game ? finishes(show, game, []).teams : show.teams;
  const suggested =
    ranking.length === 0 && game
      ? suggestedRanks(
          game,
          state.checkpoints,
          teams.map((t) => t.id),
        )
      : null;
  const initial = suggested ?? ranking.map((r) => ({ teamId: r.team.id, rank: r.rank }));
  const notes = game ? checkpointNotes(game, state.checkpoints, teams) : new Map<string, string>();

  const backToLobby = (
    <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
      Back to lobby
    </Button>
  );
  if (teams.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <Empty emoji="🪑" title="No teams to rank" />
        {backToLobby}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {entering ? (
        <>
          {suggested && !redoing && (
            <p className="rounded-2xl border-2 border-ink/30 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">
              Places filled in from the checkpoints. Change them if needed, then save.
            </p>
          )}
          <RankEntry
            key={redoing ? 'redo' : 'new'}
            teams={teams}
            initial={fromRanks(initial)}
            notes={notes}
            busy={submit.isPending}
            onCancel={redoing ? () => setRedoing(false) : undefined}
            onSave={(order) => submit.mutate({ params: { id: state.gameId }, body: { ranks: toRanks(order) } }, { onSuccess: () => setRedoing(false) })}
          />
        </>
      ) : (
        <>
          <ol className="flex flex-col gap-2">
            {ranking.map((row) => (
              <li key={row.team.id} className="flex items-center gap-2 text-2xl">
                <PlaceMark place={row.rank} />
                <TeamWithNote team={row.team} note={notes.get(row.team.id)} />
                <span className="font-display tabular-nums">+{row.points}</span>
              </li>
            ))}
          </ol>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="plain" onClick={() => setRedoing(true)}>
              <RotateCcw className="size-5" strokeWidth={3} />
              Redo
            </Button>
            <PodiumButton show={show} send={send} busy={busy} label="Podium" />
          </div>
        </>
      )}
      {!redoing && backToLobby}
      <ErrorNote error={submit.error} />
    </div>
  );
}

function PodiumControls({ send, busy }: RemoteProps<StateOf<'podium'>>) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">The winners are on screen. Hand over the prize!</p>
      <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
        Back to lobby
      </Button>
    </div>
  );
}

function TourControls({ send, busy }: RemoteProps<StateOf<'tour'>>) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">
        The TV is walking everyone through the app on a phone, on a loop, with the Wi-Fi and the address to join. Leave it up while guests arrive.
      </p>
      <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
        Back to lobby
      </Button>
    </div>
  );
}

const CONTROLS: { [P in LivePhase]: FC<RemoteProps<StateOf<P>>> } = {
  lobby: LobbyControls,
  overview: OverviewControls,
  playing: PlayControls,
  paused: PlayControls,
  turn: TurnControls,
  potato: PotatoControls,
  action: ActionControls,
  results: ResultsControls,
  podium: PodiumControls,
  tour: TourControls,
};

function GamePicker({ show, currentId, busy, onPick }: { show: Show; currentId: string | null; busy: boolean; onPick: (game: Game) => void }) {
  const update = useApi('updateGame');
  const [sheet, ask] = useConfirm();
  if (show.games.length === 0) {
    return (
      <Empty emoji="🎲" title="No games yet">
        Add some on the Games tab.
      </Empty>
    );
  }
  const toggleCompleted = (game: Game) =>
    ask(
      game.completed
        ? {
            title: 'Mark as not completed?',
            body: `"${game.name}" goes back on the to-play list. Its saved results and points stay; use Redo on its results to change them.`,
            confirm: 'Not completed',
            variant: 'primary',
            onConfirm: () =>
              update.mutate({
                params: { id: game.id },
                body: { completed: false },
              }),
          }
        : {
            title: 'Mark as completed?',
            body: `"${game.name}" gets a checkmark. Points still come only from the results you enter.`,
            confirm: 'Completed',
            variant: 'go',
            onConfirm: () =>
              update.mutate({
                params: { id: game.id },
                body: { completed: true },
              }),
          },
    );
  return (
    <>
      <ul className="flex flex-col gap-2.5">
        {show.games.map((game, i) => {
          const played = show.completedGameIds.has(game.id);
          const current = game.id === currentId;
          return (
            <li key={game.id} className="flex items-stretch gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={busy}
                onClick={() => onPick(game)}
                className={cn(
                  'flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2 text-left shadow-hard-sm active:translate-y-[2px] active:shadow-none',
                  current ? 'bg-gold' : played ? 'bg-oat' : 'bg-paper',
                )}
              >
                <span className="w-7 text-center font-display text-xl text-ink-soft">{i + 1}</span>
                <span className="text-3xl" aria-hidden>
                  {game.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-xl leading-tight">{game.name}</span>
                  <span className="block text-sm font-semibold text-ink-soft">
                    {current ? 'On screen now' : played ? 'Completed' : formatClock(game.durationSec * 1000)}
                    {game.participants && ` · ${lineupSummary(game)}`}
                  </span>
                </span>
              </motion.button>
              <button
                type="button"
                aria-label={played ? `Mark ${game.name} as not completed` : `Mark ${game.name} as completed`}
                aria-pressed={played}
                disabled={update.isPending}
                onClick={() => toggleCompleted(game)}
                className={cn(
                  'flex w-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink shadow-hard-sm active:translate-y-[2px] active:shadow-none',
                  played ? 'bg-leaf' : 'bg-paper',
                )}
              >
                {played ? <Check className="size-7" strokeWidth={4} /> : <Circle className="size-6 text-ink-soft" strokeWidth={3} />}
              </button>
            </li>
          );
        })}
      </ul>
      <ErrorNote error={update.error} />
      {sheet}
    </>
  );
}

/** While a player's super celebration fills the TV, or waits its turn, the host can take it off. */
function SuperCelebrationOnTv() {
  const onAir = useSuperCelebrations().data?.onAir ?? [];
  const now = useServerNow(500);
  const skip = useApi('skipSuperCelebration');
  const show = useShow();
  const playing = onAir.find((b) => b.startsAt <= now && now < b.endsAt);
  if (!playing && onAir.length === 0) return null;
  return (
    <Panel className="flex items-center gap-3 bg-grape text-white">
      <span className="text-3xl" aria-hidden>
        🎬
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl leading-tight">
          {playing && show ? `${castNames(playing.cast, show)}'s super celebration is on the TV` : 'A super celebration is about to play'}
        </p>
        {onAir.length > 1 && <p className="text-sm font-semibold text-white/85">{onAir.length - 1} more lined up</p>}
        <ErrorNote error={skip.error} />
      </div>
      <Button variant="gold" size="sm" disabled={skip.isPending || !playing} onClick={() => skip.mutate()}>
        Skip
      </Button>
    </Panel>
  );
}

export function RemotePage() {
  const { state } = useLive();
  const show = useShow();
  const command = useApi('liveCommand');
  if (!state || !show) return <Loading label="Tuning in…" />;

  const send = (body: LiveCommand) => command.mutate({ body }, { onSuccess: applySnapshot });
  const Controls = CONTROLS[state.phase] as FC<RemoteProps>;
  const game = 'gameId' in state ? show.gameById.get(state.gameId) : undefined;
  // Games are picked only from the lobby; every other phase has its own way back there.
  const picking = state.phase === 'lobby';
  const phase = state.phase === 'turn' && game ? TURN_PHASES[game.type] : PHASES[state.phase];

  return (
    <div className={cn('mx-auto flex w-full flex-col gap-4', picking ? 'max-w-4xl' : 'max-w-md')}>
      {/* Only in the lobby: once a game is on, the remote is all about running it. */}
      {picking && (
        <LinkButton to="/tv" target="_blank" rel="noreferrer" variant="sky" className="self-center">
          <Tv className="size-5" strokeWidth={2.75} />
          Open the TV screen
        </LinkButton>
      )}
      <div className={cn('grid w-full grid-cols-1 items-start gap-4', picking && 'lg:grid-cols-2')}>
        <div className="flex flex-col gap-4">
          <SuperCelebrationOnTv />
          <Panel className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-sky text-3xl" aria-hidden>
                {phase.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold tracking-wide text-ink-soft uppercase">On the TV now</p>
                <h1 className="truncate text-3xl">{game ? game.name : phase.label}</h1>
              </div>
              <Chip className="bg-ink text-cream">{phase.label}</Chip>
            </div>
            <Controls key={'gameId' in state ? state.gameId : state.phase} state={state} show={show} send={send} busy={command.isPending} />
            <ErrorNote error={command.error} />
          </Panel>
        </div>
        {picking && (
          <Panel className="flex flex-col gap-3">
            <h2 className="text-2xl">Pick a game</h2>
            <GamePicker show={show} currentId={game?.id ?? null} busy={command.isPending} onPick={(picked) => send({ type: 'overview', gameId: picked.id })} />
          </Panel>
        )}
      </div>
    </div>
  );
}
