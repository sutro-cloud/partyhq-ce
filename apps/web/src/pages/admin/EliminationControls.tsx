import { formatClock, potatoClock, type LiveCommand, type PlayerId } from '@playgiving/shared';
import { Dices, Drama, Flag, Hand, Play } from 'lucide-react';
import { useServerNow } from '../../api/live.ts';
import { lineup, type Show } from '../../api/queries.ts';
import { textOn } from '../../lib/color.ts';
import type { StateOf } from '../../stage/Stage.tsx';
import { Avatar } from '../../ui/Avatar.tsx';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { useConfirm } from '../../ui/Confirm.tsx';

type Elimination = StateOf<'potato' | 'action'>;
type Props<S extends Elimination> = { state: S; show: Show; send: (command: LiveCommand) => void; busy: boolean };

/** Who is out of an elimination game, by player, and the winner once one team is left. */
function useStanding(state: Elimination, show: Show) {
  const game = show.gameById.get(state.gameId);
  const outs = new Map<string, number>(state.outs.map((o) => [o.playerId, o.round]));
  const rosters = game ? lineup(show, game) : [];
  const left = rosters.filter((r) => r.players.some((p) => !outs.has(p.id)));
  return { outs, rosters, winner: left.length === 1 ? left[0]!.team : null };
}

/**
 * Every player by team. Tap someone who is out; tap again to put them back, but only in the same
 * round, so earlier outs (and the checkpoints they made) stay settled.
 */
function PlayersOut({ state, show, send, busy, locked }: Props<Elimination> & { locked: boolean }) {
  const { outs, rosters } = useStanding(state, show);
  return (
    <>
      {rosters.map(({ team, players }) => {
        const still = players.filter((p) => !outs.has(p.id)).length;
        return (
          <section key={team.id} className="flex flex-col gap-2 rounded-3xl border-[3px] border-ink bg-oat p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate rounded-full border-2 border-ink px-2.5 py-0.5 font-display text-lg" style={{ background: team.color, color: textOn(team.color) }}>
                {team.emoji} {team.name}
              </span>
              <span className="shrink-0 font-display">{still === 0 ? 'Out!' : `${still} of ${players.length} in`}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {players.map((player) => {
                const round = outs.get(player.id);
                const isOut = round !== undefined;
                const thisRound = round === state.round;
                return (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={isOut}
                    aria-label={isOut ? `${player.name} is out` : `${player.name} is in`}
                    disabled={busy || locked || (isOut && !thisRound)}
                    onClick={() => send(isOut ? { type: 'backIn', playerId: player.id as PlayerId } : { type: 'out', playerId: player.id as PlayerId })}
                    className={cn(
                      'flex min-h-14 items-center gap-2 rounded-2xl border-[3px] border-ink px-2 text-left font-display leading-tight transition-colors',
                      !isOut && 'bg-paper shadow-hard-sm',
                      thisRound && 'bg-cranberry text-white',
                      isOut && !thisRound && 'border-ink/30 bg-paper/60 text-ink-soft',
                      locked && !isOut && 'opacity-60',
                    )}
                  >
                    <span className={cn('shrink-0', isOut && !thisRound && 'opacity-40 grayscale')}>
                      <Avatar player={player} color={team.color} size="2.25rem" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{player.name}</span>
                    {isOut && <span className="shrink-0 text-sm">{thisRound ? '✕' : 'Out'}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

function LastTeamStanding({ team }: { team: NonNullable<ReturnType<typeof useStanding>['winner']> }) {
  return (
    <p className="rounded-2xl border-[3px] border-ink px-3 py-2 text-center font-display text-2xl" style={{ background: team.color, color: textOn(team.color) }}>
      🏆 {team.emoji} {team.name} is the last team standing!
    </p>
  );
}

function EndGame({ send, busy }: Pick<Props<Elimination>, 'send' | 'busy'>) {
  const [sheet, ask] = useConfirm();
  return (
    <>
      <Button
        variant="danger"
        size="sm"
        disabled={busy}
        onClick={() =>
          ask({
            title: 'End the game now?',
            body: 'The places come from who is out so far: every team still in shares the top.',
            confirm: 'End it',
            variant: 'danger',
            onConfirm: () => send({ type: 'finish' }),
          })
        }
      >
        <Flag className="size-4" strokeWidth={3} />
        End the game
      </Button>
      {sheet}
    </>
  );
}

function SeeResults({ send, busy }: Pick<Props<Elimination>, 'send' | 'busy'>) {
  return (
    <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'finish' })}>
      See the results
    </Button>
  );
}

/**
 * Hot potato on the remote. While the music plays the host can stop it early; once it stops, tap
 * everyone who is out, then resume. When one team is left, it goes to the results.
 */
export function PotatoControls(props: Props<StateOf<'potato'>>) {
  const { state, show, send, busy } = props;
  const clock = potatoClock(state, useServerNow(200));
  const { winner } = useStanding(state, show);
  const music = clock.stage === 'music';
  const outNow = state.outs.filter((o) => o.round === state.round).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xl">Round {state.round + 1}</span>
        <span className="font-semibold text-ink-soft">🎵 {formatClock(clock.playedMs)} of music</span>
      </div>

      {music ? (
        <>
          <p className="text-center font-display text-3xl">🎵 The music is playing…</p>
          <p className="text-center font-semibold text-ink-soft">It stops by itself at a random moment.</p>
          <Button variant="gold" size="lg" block disabled={busy} onClick={() => send({ type: 'pause' })}>
            <Hand className="size-6" strokeWidth={3} />
            Stop the music now
          </Button>
        </>
      ) : winner ? (
        <LastTeamStanding team={winner} />
      ) : (
        <p className="text-center font-display text-2xl">🛑 Music stopped. Tap everyone who's out.</p>
      )}

      <PlayersOut {...props} locked={music} />

      {!music &&
        (winner ? (
          <SeeResults send={send} busy={busy} />
        ) : (
          <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'resume' })}>
            <Play className="size-7" strokeWidth={3} fill="currentColor" />
            {outNow === 0 ? 'Nobody out. Resume the music' : 'Resume the music'}
          </Button>
        ))}
      <EndGame send={send} busy={busy} />
    </div>
  );
}

/**
 * Random action on the remote: show a random action on the TV as often as you like, slip in a
 * throw-off word to catch whoever moves too soon, and tap players out whenever they slip up. Only
 * the remote says which words were throw-offs; the TV shows them like any other.
 */
export function ActionControls(props: Props<StateOf<'action'>>) {
  const { state, show, send, busy } = props;
  const { winner } = useStanding(state, show);
  const hasDecoys = (show.gameById.get(state.gameId)?.decoys.length ?? 0) > 0;
  return (
    <div className="flex flex-col gap-3">
      <div className={cn('flex flex-col gap-1 rounded-3xl border-[3px] border-ink px-3 py-2', state.decoy ? 'bg-gold' : 'bg-paper')}>
        <span className="text-sm font-bold tracking-wide text-ink-soft uppercase">
          {state.round === 0 ? 'No action yet' : state.decoy ? `Throw-off word on the TV (round ${state.round})` : `Action ${state.round} on the TV`}
        </span>
        <p className="font-display text-3xl leading-tight break-words">{state.action ?? '🎲 Tap below to show the first one.'}</p>
        {state.decoy && <p className="font-semibold">Nobody should move. Tap anyone who did.</p>}
      </div>
      {winner ? (
        <>
          <LastTeamStanding team={winner} />
          <SeeResults send={send} busy={busy} />
        </>
      ) : (
        <>
          <Button variant="go" size="lg" block disabled={busy} onClick={() => send({ type: 'showAction' })}>
            <Dices className="size-7" strokeWidth={2.75} />
            {state.round === 0 ? 'Show an action' : 'Show another action'}
          </Button>
          {hasDecoys && (
            <Button variant="gold" size="lg" block disabled={busy} onClick={() => send({ type: 'showDecoy' })}>
              <Drama className="size-7" strokeWidth={2.75} />
              Throw-off word
            </Button>
          )}
        </>
      )}
      <p className="text-center font-semibold text-ink-soft">Tap anyone who is out. You can undo until the next action.</p>
      <PlayersOut {...props} locked={false} />
      <EndGame send={send} busy={busy} />
    </div>
  );
}
