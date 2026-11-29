import {
  GAME_TRANSLATED_FIELDS,
  translatedLanguages,
  LANGUAGES,
  LANGUAGE_INFO,
  type Language,
  GAME_TYPE_INFO,
  formatClock,
  liveClock,
  rankingForGame,
  tiebreakRanking,
  suggestedRanks,
  turnClock,
  type Game,
  type LiveCommand,
  type LivePhase,
  type LiveState,
  type GameType,
} from '@playgiving/shared';
import {
  Check,
  Circle,
  CirclePause,
  ListOrdered,
  Pencil,
  Flag,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Smartphone,
  Trophy,
  Tv,
  Undo2,
  Users,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FC } from 'react';
import { applySnapshot, useLive, useServerNow } from '../../api/live.ts';
import { lineup, liveGame, useApi, useGames, useShow, useSuperCelebrations, type Show } from '../../api/queries.ts';
import { castNames } from '../../stage/SuperCelebrationTakeover.tsx';
import { ResultsEntry, TeamWithNote, type Ranks } from './ResultsEntry.tsx';
import { checkpointNotes, finishes, timerMs } from '../../stage/gameClock.ts';
import type { StateOf } from '../../stage/Stage.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { LineupPicker, lineupSummary } from './Lineup.tsx';
import { Tiebreakers } from './Tiebreakers.tsx';
import { ActionControls, PotatoControls } from './EliminationControls.tsx';
import { PlaceMark } from '../../stage/Standings.tsx';
import { textOn } from '../../lib/color.ts';
import { TeamBadge } from '../../ui/Avatar.tsx';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote, HelpField, Select } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Chip, Panel } from '../../ui/Panel.tsx';
import { useT } from '../../i18n/index.ts';
import type { Catalog } from '../../i18n/index.ts';

type RemoteProps<S extends LiveState = LiveState> = {
  state: S;
  show: Show;
  send: (command: LiveCommand) => void;
  busy: boolean;
};

type PhaseKey = keyof Catalog['remote']['phases'];

/** The emoji of what is on the TV; its label is `t.remote.phases[key]`. */
const PHASES: Record<PhaseKey, string> = {
  lobby: '🛋️',
  overview: '📋',
  playing: '🎮',
  paused: '⏸️',
  turn: '👤',
  potato: '🥔',
  action: '🎲',
  results: '🥁',
  podium: '🏆',
  tour: '📱',
  guessing: '🗣️',
  match: '🤼',
};

/** What a turn is called, by game type: a word to guess, a match, or a team's go. */
const TURN_PHASES: Record<GameType, PhaseKey> = {
  countdown: 'turn',
  stopwatch: 'turn',
  guess: 'guessing',
  roundrobin: 'match',
  hotpotato: 'potato',
  randomaction: 'action',
};

/** The podium reveals the winner to the whole room, so it always asks first. */
function PodiumButton({ show, send, busy, label }: Pick<RemoteProps, 'show' | 'send' | 'busy'> & { label: string }) {
  const t = useT();
  const [sheet, ask] = useConfirm();
  const open = show.games.filter((g) => !g.completed).length;
  return (
    <>
      <Button
        variant="gold"
        disabled={busy || show.teams.length === 0}
        onClick={() =>
          ask({
            title: t.remote.podiumButton.title,
            body: (
              <>
                {t.remote.podiumButton.body}
                {open > 0 && <strong className="mt-2 block text-cranberry">{t.remote.podiumButton.notCompleted(open)}</strong>}
              </>
            ),
            confirm: t.remote.podiumButton.confirm,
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

/**
 * The lobby, a game's details, and the tour can be shown on the TV in another language, for guests who speak it.
 * Leaving the screen brings the room's language back, since the next screen starts without the choice.
 */
function TvLanguagePicker({ state, show, send, busy }: RemoteProps<StateOf<'lobby' | 'overview' | 'tour'>>) {
  const t = useT();
  const room = show.settings.language;
  // A game's details offer only the languages the game has been translated into; the show's own words come in all of them.
  const raw = useGames().data?.find((g) => state.phase === 'overview' && g.id === state.gameId);
  const offered = raw ? translatedLanguages(raw, GAME_TRANSLATED_FIELDS, room) : LANGUAGES.filter((language) => language !== room);
  const languages = LANGUAGES.filter((language) => offered.includes(language) || language === state.language);
  return (
    <HelpField label={t.remote.tvLanguage.label} help={t.remote.tvLanguage.hint}>
      {(id) => (
        <Select
          id={id}
          value={state.language ?? ''}
          disabled={busy}
          onChange={(e) => send({ type: 'tvLanguage', language: e.target.value ? (e.target.value as Language) : null })}
        >
          <option value="">{t.common.language.followRoom(LANGUAGE_INFO[room].name)}</option>
          {languages.map((language) => (
            <option key={language} value={language} lang={LANGUAGE_INFO[language].locale}>
              {LANGUAGE_INFO[language].name}
            </option>
          ))}
        </Select>
      )}
    </HelpField>
  );
}

function LobbyControls(props: RemoteProps<StateOf<'lobby'>>) {
  const { show, send, busy } = props;
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <Button variant="sky" block disabled={busy} onClick={() => send({ type: 'tour' })}>
        <Smartphone className="size-5" strokeWidth={2.75} />
        {t.remote.lobby.showTour}
      </Button>
      <PodiumButton show={show} send={send} busy={busy} label={t.remote.lobby.showPodium} />
      <SuperCelebrationPause />
      <TvLanguagePicker {...props} />
      <Tiebreakers show={show} />
    </div>
  );
}

const SEEK_SEC = 10;

/** Drives the explainer video on the TV; the remote only says what it wants, the TV's player does it. */
function VideoControls({ state, show, send, busy }: RemoteProps<StateOf<'overview'>>) {
  const t = useT();
  const { playing, fullscreen } = state.video;
  // An Instagram video plays in Instagram's own player until the server has downloaded it, and that player has no remote control.
  const video = liveGame(show, state)?.video;
  const remote = video?.kind !== 'instagram';
  return (
    <div className="flex flex-col gap-2.5 rounded-3xl border-[3px] border-ink bg-oat p-3">
      <p className="font-display text-lg leading-none text-ink-soft">{t.remote.video.title}</p>
      {video?.kind === 'instagram' && (
        <p className="text-sm font-semibold text-ink-soft">
          {video.download.status === 'downloading' ? t.remote.video.instagramDownloading : t.remote.video.instagramFailed}
        </p>
      )}
      {remote && (
        <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2">
          <Button
            variant="plain"
            className="min-w-0 px-2"
            disabled={busy}
            aria-label={t.remote.video.back(SEEK_SEC)}
            onClick={() => send({ type: 'video', seekBySec: -SEEK_SEC })}
          >
            <RotateCcw className="size-5" strokeWidth={3} />
            {t.remote.video.step(SEEK_SEC)}
          </Button>
          <Button variant={playing ? 'gold' : 'go'} className="min-w-0 px-2" disabled={busy} onClick={() => send({ type: 'video', playing: !playing })}>
            {playing ? <Pause className="size-6" strokeWidth={3} fill="currentColor" /> : <Play className="size-6" strokeWidth={3} fill="currentColor" />}
            {playing ? t.remote.controls.pause : t.remote.video.play}
          </Button>
          <Button
            variant="plain"
            className="min-w-0 px-2"
            disabled={busy}
            aria-label={t.remote.video.forward(SEEK_SEC)}
            onClick={() => send({ type: 'video', seekBySec: SEEK_SEC })}
          >
            {t.remote.video.step(SEEK_SEC)}
            <RotateCw className="size-5" strokeWidth={3} />
          </Button>
        </div>
      )}
      <Button variant="plain" block disabled={busy} onClick={() => send({ type: 'video', fullscreen: !fullscreen })}>
        {fullscreen ? <Minimize className="size-5" strokeWidth={3} /> : <Maximize className="size-5" strokeWidth={3} />}
        {fullscreen ? t.remote.video.exitFullScreen : t.remote.video.fullScreen}
      </Button>
    </div>
  );
}

function OverviewControls(props: RemoteProps<StateOf<'overview'>>) {
  const t = useT();
  const { state, show, send, busy } = props;
  const game = liveGame(show, state);
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {game?.video && <VideoControls {...props} />}
      {game && state.tiebreak !== null ? (
        <p className="rounded-2xl border-2 border-ink/30 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">{t.remote.overview.tiebreakNote}</p>
      ) : (
        game && (
          <>
            <Button variant="sky" block onClick={() => setPicking(true)}>
              <Users className="size-5" strokeWidth={2.75} />
              {t.remote.overview.whoIsPlaying(lineupSummary(game, t))}
            </Button>
            <Sheet open={picking} onClose={() => setPicking(false)} title={t.remote.overview.whoPlays(game.name)}>
              <LineupPicker key={JSON.stringify(game.participants)} game={game} show={show} onSaved={() => setPicking(false)} />
            </Sheet>
          </>
        )
      )}
      <TvLanguagePicker {...props} />
      <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'start' })}>
        <Play className="size-7" strokeWidth={3} fill="currentColor" />
        {t.remote.overview.start}
      </Button>
      <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
        {t.common.backToLobby}
      </Button>
    </div>
  );
}

function PlayControls({ state, show, send, busy }: RemoteProps<StateOf<'playing' | 'paused'>>) {
  const t = useT();
  const clock = liveClock(state, useServerNow(200));
  const game = liveGame(show, state);
  const over = clock.stage === 'timeup';
  const counting = clock.stage === 'countdown';
  // Only a countdown counts down; the others count up to their time limit.
  const info = game && game.type !== 'countdown' ? GAME_TYPE_INFO[game.type] : null;
  const time = game ? formatClock(timerMs(game, state, clock)) : '';
  const readout = counting ? t.remote.play.startingIn(clock.count) : over ? t.remote.controls.timeUp : time;
  return (
    <div className="flex flex-col gap-3">
      <div className="text-center">
        <p className={cn('font-display text-6xl tabular-nums', over && 'text-cranberry')}>{readout}</p>
        {game && !counting && !over && (
          <p className="font-semibold text-ink-soft">
            {info
              ? `${info.emoji} ${t.remote.play.endsAt(t.gameTypes[game.type].label, formatClock(clock.durationMs))}`
              : `${GAME_TYPE_INFO.countdown.emoji} ${t.gameTypes.countdown.label}`}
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
            {t.remote.controls.resume}
          </Button>
        ) : (
          <Button variant="gold" size="lg" disabled={busy || over} onClick={() => send({ type: 'pause' })}>
            <Pause className="size-6" strokeWidth={3} fill="currentColor" />
            {t.remote.controls.pause}
          </Button>
        )}
        <Button variant={over ? 'go' : 'danger'} size="lg" disabled={busy} onClick={() => send({ type: 'finish' })}>
          <Flag className="size-6" strokeWidth={3} />
          {over ? t.remote.play.results : t.remote.controls.finish}
        </Button>
      </div>
    </div>
  );
}

/** Guess the word with every team at once: the one word on the TV, and a confirmed re-draw. */
function SharedWord({ word, busy, onRedraw }: { word: string; busy: boolean; onRedraw: () => void }) {
  const t = useT();
  const [sheet, ask] = useConfirm();
  return (
    <div className="flex items-center gap-3 rounded-3xl border-[3px] border-ink bg-paper px-3 py-2">
      <div className="min-w-0 flex-1">
        <span className="text-sm font-bold tracking-wide text-ink-soft uppercase">{t.remote.word.onTv}</span>
        <p className="font-display text-3xl leading-tight break-words">{word}</p>
      </div>
      <Button
        variant="plain"
        size="sm"
        disabled={busy}
        onClick={() =>
          ask({ title: t.remote.word.redrawTitle, body: t.remote.word.redrawAllBody, confirm: t.remote.word.redraw, variant: 'gold', onConfirm: onRedraw })
        }
      >
        <RotateCcw className="size-4" strokeWidth={3} />
        {t.remote.word.redraw}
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
  const t = useT();
  const { teams, finished } = finishes(show, game, state.checkpoints);
  const losing = game.ranking === 'first-loses';
  const guessing = game.type === 'guess';
  const c = t.remote.checkpoints;
  const prompt = guessing ? c.promptGuess : losing ? c.promptOut : c.promptFinish;
  const verb = guessing ? c.guessed : losing ? c.out : c.finished;
  const tapLabel = guessing ? c.tapGuessed : losing ? c.tapOut : c.tapFinished;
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
            aria-label={done ? c.undoTeam(team.name) : tapLabel(team.name)}
            className={cn(
              'flex min-h-14 items-center gap-2 rounded-2xl border-[3px] border-ink px-3 text-start font-display text-xl shadow-hard-sm active:translate-y-[2px] active:shadow-none disabled:opacity-50',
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
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-cream" title={c.undo}>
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
  const type = liveGame(props.show, props.state)?.type;
  if (type === 'roundrobin') return <MatchControls {...props} />;
  return type === 'guess' ? <GuessControls {...props} /> : <TeamTurnControls {...props} />;
}

/**
 * A countdown or stopwatch game played one team at a time: start the team's clock, then tap
 * Finished when they are done (their time is their checkpoint), or move on without a time.
 */
function TeamTurnControls({ state, show, send, busy }: RemoteProps<StateOf<'turn'>>) {
  const t = useT();
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const game = liveGame(show, state);
  const team = show.teamById.get(state.rounds[state.index]![0]!);
  const name = team?.name ?? t.remote.turn.thisTeam;
  const counting = game?.type === 'countdown';
  const idle = clock.stage === 'draw';
  const timeup = clock.stage === 'timeup';
  const readout = idle
    ? formatClock(counting ? clock.durationMs : 0)
    : timeup
      ? t.remote.controls.timeUp
      : formatClock(counting ? clock.remainingMs : clock.elapsedMs);
  const last = state.index + 1 >= state.rounds.length;
  return (
    <div className="flex flex-col gap-3">
      {team && (
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border-[2.5px] border-ink px-3 py-1 font-display text-xl" style={{ background: team.color, color: textOn(team.color) }}>
            {team.emoji} {t.remote.turn.turnOf(team.name)}
          </span>
          <span className="font-semibold text-ink-soft">{t.remote.turn.teamCount(state.index + 1, state.rounds.length)}</span>
        </div>
      )}
      <p className={cn('text-center font-display text-6xl tabular-nums', timeup && 'text-cranberry')}>{readout}</p>
      {idle ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'startRound' })}>
          <Play className="size-7" strokeWidth={3} fill="currentColor" />
          {t.remote.turn.startTurn(name)}
        </Button>
      ) : timeup ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'nextTurn' })}>
          {last ? t.remote.controls.seeResults : t.remote.controls.nextTeam}
        </Button>
      ) : (
        <>
          <Button variant="go" size="lg" block disabled={busy} onClick={() => team && send({ type: 'won', teamId: team.id })}>
            <Check className="size-7" strokeWidth={3.5} />
            {t.remote.turn.finished}
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            {state.timer.state === 'paused' ? (
              <Button variant="go" disabled={busy} onClick={() => send({ type: 'resume' })}>
                <Play className="size-5" strokeWidth={3} fill="currentColor" />
                {t.remote.controls.resume}
              </Button>
            ) : (
              <Button variant="gold" disabled={busy} onClick={() => send({ type: 'pause' })}>
                <Pause className="size-5" strokeWidth={3} fill="currentColor" />
                {t.remote.controls.pause}
              </Button>
            )}
            <Button
              variant="plain"
              disabled={busy}
              onClick={() =>
                ask({
                  title: t.remote.turn.skipTitle(name),
                  body: t.remote.turn.skipBody(name),
                  confirm: t.remote.turn.skipConfirm,
                  variant: 'danger',
                  onConfirm: () => send({ type: 'nextTurn' }),
                })
              }
            >
              {t.remote.turn.skipTeam}
            </Button>
          </div>
        </>
      )}
      <Button variant="danger" size="sm" disabled={busy} onClick={() => send({ type: 'finish' })}>
        <Flag className="size-4" strokeWidth={3} />
        {t.remote.controls.endGame}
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
  const t = useT();
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const teams = state.rounds[state.index]!.flatMap((id) => show.teamById.get(id) ?? []);
  const started = clock.stage !== 'draw';
  const timeup = clock.stage === 'timeup';
  const readout = !started ? t.remote.controls.ready : timeup ? t.remote.controls.timeUp : formatClock(clock.elapsedMs);
  const last = state.index + 1 >= state.rounds.length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xl">{t.remote.match.matchCount(state.index + 1, state.rounds.length)}</span>
        <span className="font-semibold text-ink-soft">{t.remote.match.upTo(formatClock(clock.durationMs))}</span>
      </div>
      <div className="flex items-center gap-2">
        {teams.map((team, i) => (
          <span key={team.id} className="contents">
            {i > 0 && <span className="font-display text-xl text-ink-soft">{t.remote.match.versus}</span>}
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
          {t.remote.match.start}
        </Button>
      ) : (
        <>
          <p className="text-center font-semibold text-ink-soft">{timeup ? t.remote.match.tapWinnerAtBuzzer : t.remote.match.tapWinner}</p>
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
                {t.remote.match.won(team.name)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {timeup ? (
              <span />
            ) : state.timer.state === 'paused' ? (
              <Button variant="go" disabled={busy} onClick={() => send({ type: 'resume' })}>
                <Play className="size-5" strokeWidth={3} fill="currentColor" />
                {t.remote.controls.resume}
              </Button>
            ) : (
              <Button variant="gold" disabled={busy} onClick={() => send({ type: 'pause' })}>
                <Pause className="size-5" strokeWidth={3} fill="currentColor" />
                {t.remote.controls.pause}
              </Button>
            )}
            <Button
              variant="plain"
              disabled={busy}
              onClick={() =>
                ask({
                  title: t.remote.match.noWinnerTitle,
                  body: t.remote.match.noWinnerBody,
                  confirm: last ? t.remote.match.noWinnerSeeResults : t.remote.match.noWinnerNext,
                  variant: 'danger',
                  onConfirm: () => send({ type: 'nextTurn' }),
                })
              }
            >
              {t.remote.match.noWinner}
            </Button>
          </div>
        </>
      )}
      <Button variant="danger" size="sm" disabled={busy} onClick={() => send({ type: 'finish' })}>
        <Flag className="size-4" strokeWidth={3} />
        {t.remote.controls.endGame}
      </Button>
      {sheet}
    </div>
  );
}

function GuessControls({ state, show, send, busy }: RemoteProps<StateOf<'turn'>>) {
  const t = useT();
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const team = show.teamById.get(state.rounds[state.index]![0]!);
  const name = team?.name ?? t.remote.turn.thisTeam;
  const drawing = clock.stage === 'draw';
  const timeup = clock.stage === 'timeup';
  const readout = drawing ? t.remote.controls.ready : timeup ? t.remote.controls.timeUp : formatClock(clock.elapsedMs);
  return (
    <div className="flex flex-col gap-3">
      {team && (
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border-[2.5px] border-ink px-3 py-1 font-display text-xl" style={{ background: team.color, color: textOn(team.color) }}>
            {team.emoji} {t.remote.turn.turnOf(team.name)}
          </span>
          <span className="font-semibold text-ink-soft">{t.remote.turn.teamCount(state.index + 1, state.rounds.length)}</span>
        </div>
      )}
      <div className="text-center">
        <p className={cn('font-display text-6xl tabular-nums', timeup && 'text-cranberry')}>{readout}</p>
        {!drawing && !timeup && <p className="font-semibold text-ink-soft">{t.remote.guess.stopsAt(formatClock(clock.durationMs))}</p>}
      </div>
      <div className="flex min-h-20 flex-col items-center justify-center rounded-3xl border-[3px] border-ink bg-paper px-3 py-2 text-center">
        <span className="text-sm font-bold tracking-wide text-ink-soft uppercase">{state.word ? t.remote.word.onTv : t.remote.word.none}</span>
        {state.word && <span className="font-display text-3xl leading-tight break-words">{state.word}</span>}
      </div>

      {drawing ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'draw' })}>
          🎲 {t.remote.guess.draw}
        </Button>
      ) : timeup ? (
        <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'nextTurn' })}>
          {state.index + 1 < state.rounds.length ? t.remote.controls.nextTeam : t.remote.controls.seeResults}
        </Button>
      ) : (
        <>
          <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'guessed' })}>
            <Check className="size-7" strokeWidth={3.5} />
            {t.remote.guess.guessed}
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="plain"
              disabled={busy}
              onClick={() =>
                ask({
                  title: t.remote.word.redrawTitle,
                  body: t.remote.guess.redrawBody(name),
                  confirm: t.remote.word.redraw,
                  variant: 'gold',
                  onConfirm: () => send({ type: 'redraw' }),
                })
              }
            >
              <RotateCcw className="size-5" strokeWidth={3} />
              {t.remote.guess.redrawWord}
            </Button>
            {state.timer.state === 'paused' ? (
              <Button variant="go" disabled={busy} onClick={() => send({ type: 'resume' })}>
                <Play className="size-5" strokeWidth={3} fill="currentColor" />
                {t.remote.controls.resume}
              </Button>
            ) : (
              <Button variant="gold" disabled={busy} onClick={() => send({ type: 'pause' })}>
                <Pause className="size-5" strokeWidth={3} fill="currentColor" />
                {t.remote.controls.pause}
              </Button>
            )}
          </div>
          <Button
            variant="plain"
            disabled={busy}
            onClick={() =>
              ask({
                title: t.remote.turn.skipTitle(name),
                body: t.remote.turn.skipBody(name),
                confirm: t.remote.turn.skipConfirm,
                variant: 'danger',
                onConfirm: () => send({ type: 'nextTurn' }),
              })
            }
          >
            {t.remote.turn.skipTeam}
          </Button>
        </>
      )}
      <Button variant="danger" size="sm" disabled={busy} onClick={() => send({ type: 'finish' })}>
        <Flag className="size-4" strokeWidth={3} />
        {t.remote.controls.endGame}
      </Button>
      {sheet}
    </div>
  );
}

/** A team on the results screen, with its checkpoint time underneath to check the place against. */
function ResultsControls({ state, show, send, busy }: RemoteProps<StateOf<'results'>>) {
  const t = useT();
  const submit = useApi('submitResults');
  const submitTiebreak = useApi('submitTiebreakResults');
  const [redoing, setRedoing] = useState(false);
  // A tiebreaker's places go on the tiebreaker, never on the game: they settle the tie and score nothing.
  const tiebreak = state.tiebreak === null ? undefined : show.tiebreakById.get(state.tiebreak);
  const ranking = tiebreak ? tiebreakRanking(tiebreak, show.teams) : rankingForGame(state.gameId, show.teams, show.results, show.settings.pointsByRank);
  const entering = redoing || ranking.length === 0;
  const game = liveGame(show, state);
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
  const notes = game ? checkpointNotes(game, state.checkpoints, teams, t) : new Map<string, string>();

  const backToLobby = (
    <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
      {t.common.backToLobby}
    </Button>
  );
  if (teams.length === 0 || (state.tiebreak !== null && !tiebreak)) {
    return (
      <div className="flex flex-col gap-3">
        <Empty emoji="🪑" title={teams.length === 0 ? t.remote.results.noTeams : t.remote.results.tiebreakRemoved} />
        {backToLobby}
      </div>
    );
  }
  const save = (ranks: Ranks) => {
    const body = { ranks };
    const done = { onSuccess: () => setRedoing(false) };
    if (tiebreak) submitTiebreak.mutate({ params: { id: tiebreak.id }, body }, done);
    else submit.mutate({ params: { id: state.gameId }, body }, done);
  };

  return (
    <div className="flex flex-col gap-3">
      {entering ? (
        <>
          {suggested && !redoing && (
            <p className="rounded-2xl border-2 border-ink/30 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">{t.remote.results.suggestedNote}</p>
          )}
          <ResultsEntry
            key={redoing ? 'redo' : 'new'}
            teams={teams}
            initial={initial}
            notes={notes}
            pointsByRank={tiebreak ? undefined : show.settings.pointsByRank}
            busy={submit.isPending || submitTiebreak.isPending}
            onCancel={redoing ? () => setRedoing(false) : undefined}
            onSave={save}
          />
        </>
      ) : (
        <>
          <ol className="flex flex-col gap-2">
            {ranking.map((row) => (
              <li key={row.team.id} className="flex items-center gap-2 text-2xl">
                <PlaceMark place={row.rank} />
                <TeamWithNote team={row.team} note={notes.get(row.team.id)} />
                {!tiebreak && <span className="font-display tabular-nums">+{row.points}</span>}
              </li>
            ))}
          </ol>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="plain" onClick={() => setRedoing(true)}>
              <RotateCcw className="size-5" strokeWidth={3} />
              {t.remote.results.redo}
            </Button>
            <PodiumButton show={show} send={send} busy={busy} label={t.remote.results.podium} />
          </div>
        </>
      )}
      {!redoing && backToLobby}
      <ErrorNote error={submit.error ?? submitTiebreak.error} />
    </div>
  );
}

function PodiumControls({ send, busy }: RemoteProps<StateOf<'podium'>>) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">{t.remote.podium.winnersOnScreen}</p>
      <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
        {t.common.backToLobby}
      </Button>
    </div>
  );
}

function TourControls(props: RemoteProps<StateOf<'tour'>>) {
  const { send, busy } = props;
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">{t.remote.tour.onTv}</p>
      <TvLanguagePicker {...props} />
      <Button variant="plain" disabled={busy} onClick={() => send({ type: 'lobby' })}>
        {t.common.backToLobby}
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

/**
 * A completed game's places and points, and a way to change them later, without the TV: the host fixes a mistake
 * found after the show has moved on.
 */
function CompletedResults({ game, show }: { game: Game; show: Show }) {
  const t = useT();
  const submit = useApi('submitResults');
  const ranking = rankingForGame(game.id, show.teams, show.results, show.settings.pointsByRank);
  const [editing, setEditing] = useState(ranking.length === 0);
  // The game's teams now, and any team a saved result still names.
  const teams = [...lineup(show, game).map((r) => r.team), ...ranking.map((r) => r.team)].filter(
    (team, i, all) => all.findIndex((other) => other.id === team.id) === i,
  );
  if (editing) {
    return (
      <div className="flex flex-col gap-3">
        <ResultsEntry
          teams={teams}
          initial={ranking.map((r) => ({ teamId: r.team.id, rank: r.rank }))}
          notes={new Map()}
          pointsByRank={show.settings.pointsByRank}
          busy={submit.isPending}
          onCancel={ranking.length > 0 ? () => setEditing(false) : undefined}
          onSave={(ranks) => submit.mutate({ params: { id: game.id }, body: { ranks } }, { onSuccess: () => setEditing(false) })}
        />
        <ErrorNote error={submit.error} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2">
        {ranking.map((row) => (
          <li key={row.team.id} className="flex items-center gap-2 text-2xl">
            <PlaceMark place={row.rank} />
            <TeamWithNote team={row.team} note={undefined} />
            <span className="font-display tabular-nums">+{row.points}</span>
          </li>
        ))}
      </ol>
      <Button variant="plain" onClick={() => setEditing(true)}>
        <Pencil className="size-5" strokeWidth={2.75} />
        {t.remote.results.change}
      </Button>
    </div>
  );
}

function GamePicker({ show, currentId, busy, onPick }: { show: Show; currentId: string | null; busy: boolean; onPick: (game: Game) => void }) {
  const t = useT();
  const update = useApi('updateGame');
  const [sheet, ask] = useConfirm();
  const [resultsOf, setResultsOf] = useState<Game | null>(null);
  if (show.games.length === 0) {
    return (
      <Empty emoji="🎲" title={t.remote.gamePicker.emptyTitle}>
        {t.remote.gamePicker.emptyBody}
      </Empty>
    );
  }
  const toggleCompleted = (game: Game) =>
    ask(
      game.completed
        ? {
            title: t.remote.gamePicker.notCompletedTitle,
            body: t.remote.gamePicker.notCompletedBody(game.name),
            confirm: t.remote.gamePicker.notCompletedConfirm,
            variant: 'primary',
            onConfirm: () =>
              update.mutate({
                params: { id: game.id },
                body: { completed: false },
              }),
          }
        : {
            title: t.remote.gamePicker.completedTitle,
            body: t.remote.gamePicker.completedBody(game.name),
            confirm: t.remote.gamePicker.completedConfirm,
            variant: 'go',
            onConfirm: () =>
              update.mutate({
                params: { id: game.id },
                body: { completed: true },
              }),
          },
    );
  // Games still to play come first, in the show's order, so the next one is at the top; completed ones sink below.
  const number = new Map(show.games.map((game, i) => [game.id, i + 1]));
  const ahead = show.games.filter((game) => !show.completedGameIds.has(game.id));
  const done = show.games.filter((game) => show.completedGameIds.has(game.id));
  const next = ahead.find((game) => game.id !== currentId);
  return (
    <>
      <ul className="flex flex-col gap-2.5">
        {[...ahead, ...done].flatMap((game) => {
          const played = show.completedGameIds.has(game.id);
          const current = game.id === currentId;
          const divider =
            game === done[0] && ahead.length > 0
              ? [
                  <motion.li layout key="completed" className="flex items-center gap-2 pt-1 font-display text-sm text-ink-soft">
                    <Check className="size-4" strokeWidth={3.5} aria-hidden />
                    {t.remote.gamePicker.completedSection}
                    <span className="h-0.5 flex-1 rounded-full bg-ink/15" aria-hidden />
                  </motion.li>,
                ]
              : [];
          return [
            ...divider,
            <motion.li layout key={game.id} className="flex items-stretch gap-2" transition={{ type: 'spring', stiffness: 400, damping: 34 }}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={busy}
                onClick={() => onPick(game)}
                className={cn(
                  'flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-2xl border-[3px] border-ink px-2.5 py-1.5 text-start shadow-hard-sm active:translate-y-[2px] active:shadow-none sm:min-h-16 sm:gap-3 sm:px-3 sm:py-2',
                  current ? 'bg-gold' : played ? 'bg-oat' : 'bg-paper',
                )}
              >
                <span className="w-5 shrink-0 text-center font-display text-base text-ink-soft sm:w-7 sm:text-xl">{number.get(game.id)}</span>
                <span className="text-2xl sm:text-3xl" aria-hidden>
                  {game.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-lg leading-tight sm:text-xl">{game.name}</span>
                  <span className="block truncate text-xs font-semibold text-ink-soft sm:text-sm">
                    {current
                      ? t.remote.gamePicker.onScreen
                      : played
                        ? t.remote.gamePicker.completed
                        : game === next
                          ? `${t.remote.gamePicker.upNext} · ${formatClock(game.durationSec * 1000)}`
                          : formatClock(game.durationSec * 1000)}
                    {game.participants && ` · ${lineupSummary(game, t)}`}
                  </span>
                </span>
              </motion.button>
              {(played || show.scoredGameIds.has(game.id)) && (
                <button
                  type="button"
                  aria-label={t.remote.gamePicker.resultsOf(game.name)}
                  onClick={() => setResultsOf(game)}
                  className="flex w-10 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-paper shadow-hard-sm active:translate-y-[2px] active:shadow-none sm:w-12"
                >
                  <ListOrdered className="size-5 sm:size-6" strokeWidth={2.75} />
                </button>
              )}
              <button
                type="button"
                aria-label={played ? t.remote.gamePicker.markNotCompleted(game.name) : t.remote.gamePicker.markCompleted(game.name)}
                aria-pressed={played}
                disabled={update.isPending}
                onClick={() => toggleCompleted(game)}
                className={cn(
                  'flex w-11 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink shadow-hard-sm active:translate-y-[2px] active:shadow-none sm:w-14',
                  played ? 'bg-leaf' : 'bg-paper',
                )}
              >
                {played ? <Check className="size-6 sm:size-7" strokeWidth={4} /> : <Circle className="size-5 text-ink-soft sm:size-6" strokeWidth={3} />}
              </button>
            </motion.li>,
          ];
        })}
      </ul>
      <ErrorNote error={update.error} />
      {sheet}
      <Sheet open={resultsOf !== null} onClose={() => setResultsOf(null)} title={resultsOf ? t.remote.gamePicker.resultsTitle(resultsOf.name) : ''}>
        {resultsOf && <CompletedResults key={resultsOf.id} game={resultsOf} show={show} />}
      </Sheet>
    </>
  );
}

/** While a player's super celebration fills the TV, or waits its turn, the host can take it off. */
function SuperCelebrationOnTv() {
  const t = useT();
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
          {playing && show ? t.remote.superCelebration.onTv(castNames(playing.cast, show, t)) : t.remote.superCelebration.aboutToPlay}
        </p>
        {onAir.length > 1 && <p className="text-sm font-semibold text-white/85">{t.remote.superCelebration.moreLinedUp(onAir.length - 1)}</p>}
        <ErrorNote error={skip.error} />
      </div>
      <Button variant="gold" size="sm" disabled={skip.isPending || !playing} onClick={() => skip.mutate()}>
        {t.remote.superCelebration.skip}
      </Button>
    </Panel>
  );
}

/**
 * Lets the host pause super celebrations on the TV when they get to be too much, and bring them back. Paused, guests can
 * still make videos but not send them to the TV. Only for a room with super celebrations turned on in Settings.
 */
function SuperCelebrationPause() {
  const t = useT();
  const state = useSuperCelebrations().data;
  const pause = useApi('pauseSuperCelebrations');
  if (!state?.available) return null;
  const set = (paused: boolean) => pause.mutate({ body: { paused } });
  if (state.paused) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border-[3px] border-ink bg-oat p-3">
        <p className="flex items-center gap-2 font-display text-lg leading-tight">
          <VolumeX className="size-6 shrink-0" strokeWidth={2.5} aria-hidden />
          {t.remote.superCelebration.paused}
        </p>
        <Button variant="go" block disabled={pause.isPending} onClick={() => set(false)}>
          {t.remote.superCelebration.resume}
        </Button>
        <ErrorNote error={pause.error} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <Button variant="plain" block disabled={!state.enabled || pause.isPending} onClick={() => set(true)}>
        <CirclePause className="size-5" strokeWidth={2.75} />
        {t.remote.superCelebration.pause}
      </Button>
      {!state.enabled && <p className="ps-1 text-sm font-semibold text-ink-soft">{t.remote.superCelebration.offInSettings}</p>}
      <ErrorNote error={pause.error} />
    </div>
  );
}

export function RemotePage() {
  const t = useT();
  const { state } = useLive();
  const show = useShow();
  const command = useApi('liveCommand');
  if (!state || !show) return <Loading label={t.common.tuningIn} />;

  const send = (body: LiveCommand) => command.mutate({ body }, { onSuccess: applySnapshot });
  const Controls = CONTROLS[state.phase] as FC<RemoteProps>;
  const game = 'gameId' in state ? liveGame(show, state) : undefined;
  // Games are picked only from the lobby; every other phase has its own way back there.
  const picking = state.phase === 'lobby';
  const phase = state.phase === 'turn' && game ? TURN_PHASES[game.type] : state.phase;

  return (
    <div className={cn('mx-auto flex w-full flex-col gap-4', picking ? 'max-w-4xl' : 'max-w-md')}>
      {/* Only in the lobby: once a game is on, the remote is all about running it. */}
      {picking && (
        <LinkButton to="/tv" target="_blank" rel="noreferrer" variant="sky" className="self-center">
          <Tv className="size-5" strokeWidth={2.75} />
          {t.remote.page.openTv}
        </LinkButton>
      )}
      <div className={cn('grid w-full grid-cols-1 items-start gap-4', picking && 'lg:grid-cols-2')}>
        <div className="flex flex-col gap-4">
          <SuperCelebrationOnTv />
          <Panel className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-sky text-3xl" aria-hidden>
                {PHASES[phase]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold tracking-wide text-ink-soft uppercase">{t.remote.page.onTvNow}</p>
                <h1 className="truncate text-3xl">
                  {game ? ('tiebreak' in state && state.tiebreak !== null ? `⚖️ ${game.name}` : game.name) : t.remote.phases[phase]}
                </h1>
              </div>
              <Chip className="bg-ink text-cream">{t.remote.phases[phase]}</Chip>
            </div>
            <Controls key={'gameId' in state ? state.gameId : state.phase} state={state} show={show} send={send} busy={command.isPending} />
            <ErrorNote error={command.error} />
          </Panel>
        </div>
        {picking && (
          <Panel className="flex flex-col gap-3">
            <div>
              <h2 className="text-2xl">{t.remote.page.pickGame}</h2>
              <p className="text-sm font-semibold text-ink-soft">{t.remote.gamePicker.hint}</p>
            </div>
            <GamePicker show={show} currentId={game?.id ?? null} busy={command.isPending} onPick={(picked) => send({ type: 'overview', gameId: picked.id })} />
          </Panel>
        )}
      </div>
    </div>
  );
}
