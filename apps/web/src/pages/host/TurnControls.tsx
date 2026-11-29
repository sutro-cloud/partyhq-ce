import { formatClock, turnClock, type LiveCommand } from '@playgiving/shared';
import { Check, Flag, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { useServerNow } from '../../api/live.ts';
import { liveGame, type Show } from '../../api/queries.ts';
import { textOn } from '../../lib/color.ts';
import type { StateOf } from '../../stage/Stage.tsx';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { useConfirm } from '../../ui/Confirm.tsx';
import { useT } from '../../i18n/index.ts';

type Props = { state: StateOf<'turn'>; show: Show; send: (command: LiveCommand) => void; busy: boolean };

/** Turn-based games: a round robin's matches, Guess the word's word drawing, or a timed game played one team at a time. */
export function TurnControls(props: Props) {
  const type = liveGame(props.show, props.state)?.type;
  if (type === 'roundrobin') return <MatchControls {...props} />;
  return type === 'guess' ? <GuessControls {...props} /> : <TeamTurnControls {...props} />;
}

/**
 * A countdown or stopwatch game played one team at a time: start the team's clock, then tap
 * Finished when they are done (their time is their checkpoint), or move on without a time.
 */
function TeamTurnControls({ state, show, send, busy }: Props) {
  const t = useT();
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const game = liveGame(show, state);
  const teamId = state.rounds[state.index]?.[0];
  const team = teamId === undefined ? undefined : show.teamById.get(teamId);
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
function MatchControls({ state, show, send, busy }: Props) {
  const t = useT();
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const teams = (state.rounds[state.index] ?? []).flatMap((id) => show.teamById.get(id) ?? []);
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

/**
 * Guess the word, one team at a time: draw a word (which starts the team's stopwatch), then mark
 * it guessed or move on. The host sees the word to judge guesses; re-drawing and skipping ask
 * first, since both change a team's turn.
 */
function GuessControls({ state, show, send, busy }: Props) {
  const t = useT();
  const clock = turnClock(state, useServerNow(200));
  const [sheet, ask] = useConfirm();
  const teamId = state.rounds[state.index]?.[0];
  const team = teamId === undefined ? undefined : show.teamById.get(teamId);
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
