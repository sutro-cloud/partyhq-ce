import { competitionRanks, pointsForRank, type Team, type TeamId } from '@playgiving/shared';
import { Check, Equal, RotateCcw, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { PlaceMark } from '../../stage/Standings.tsx';
import { TeamBadge } from '../../ui/Avatar.tsx';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';

export type Ranks = { teamId: TeamId; rank: number }[];

export function TeamWithNote({ team, note }: { team: Team; note: string | undefined }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
      <TeamBadge team={team} className="max-w-full min-w-0" />
      {note && <span className="ps-2 font-sans text-sm font-semibold whitespace-nowrap text-ink-soft tabular-nums">{note}</span>}
    </span>
  );
}

/**
 * The host gives each team its place, a row of place buttons per team; two teams on the same place are tied, and show
 * as one group. Places count the standard way (two teams tied for 1st are followed by 3rd), so each row shows the place
 * it counts as and its points while the host picks.
 */
export function ResultsEntry({
  teams,
  initial,
  notes,
  pointsByRank,
  busy,
  onSave,
  onCancel,
}: {
  teams: Team[];
  initial: Ranks;
  /** Each team's checkpoint time, to check the places against. */
  notes: Map<string, string>;
  /** Left out for a tiebreaker, which scores no points. */
  pointsByRank?: readonly number[];
  busy: boolean;
  onSave: (ranks: Ranks) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const [picked, setPicked] = useState(() => new Map(initial.filter((r) => teams.some((team) => team.id === r.teamId)).map((r) => [r.teamId, r.rank])));
  const ranks = competitionRanks(picked);
  const unplaced = teams.filter((team) => !picked.has(team.id));
  const order = [...teams].sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity) || teams.indexOf(a) - teams.indexOf(b));
  // Consecutive teams on one place make one group; the unplaced ones close the list.
  const groups: { rank: number | null; teams: Team[] }[] = [];
  for (const team of order) {
    const rank = ranks.get(team.id) ?? null;
    const last = groups.at(-1);
    if (last && last.rank === rank) last.teams.push(team);
    else groups.push({ rank, teams: [team] });
  }

  const pick = (teamId: TeamId, place: number) =>
    setPicked((current) => {
      const next = new Map(current);
      if (next.get(teamId) === place) next.delete(teamId);
      else next.set(teamId, place);
      return next;
    });
  const restLast = () =>
    setPicked((current) => {
      const next = new Map(current);
      const last = current.size + 1;
      for (const team of unplaced) next.set(team.id, last);
      return next;
    });

  const row = (team: Team) => {
    const chosen = picked.get(team.id);
    const rank = ranks.get(team.id);
    return (
      <motion.li layout key={team.id} className="flex flex-col gap-2" transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
        <div className="flex items-center gap-2 text-2xl">
          {rank ? <PlaceMark place={rank} /> : <span className="inline-flex w-[1.5em] shrink-0 justify-center font-display text-ink-soft">–</span>}
          <TeamWithNote team={team} note={notes.get(team.id)} />
          {rank && pointsByRank && <span className="shrink-0 font-display text-xl tabular-nums">+{pointsForRank(rank, pointsByRank)}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5 ps-[1.5em]" role="radiogroup" aria-label={t.remote.results.placeOf(team.name)}>
          {teams.map((_, i) => {
            const place = i + 1;
            const on = chosen === place;
            return (
              <button
                key={place}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pick(team.id, place)}
                className={cn(
                  'min-h-10 min-w-12 rounded-full border-[2.5px] px-3 font-display text-base leading-none',
                  on ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/25 bg-paper text-ink-soft',
                )}
              >
                {t.common.ordinal(place)}
              </button>
            );
          })}
        </div>
        {chosen !== undefined && rank !== undefined && chosen !== rank && (
          <p className="ps-[1.5em] text-sm font-semibold text-ink-soft">{t.remote.results.countsAs(t.common.ordinal(rank))}</p>
        )}
      </motion.li>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-semibold">{t.remote.results.pickPlaces}</p>
      {/* No exit animations: a row moving into or out of a tie must never show twice. */}
      <ol className="flex flex-col gap-3">
        {groups.map((group) =>
          group.rank !== null && group.teams.length > 1 ? (
            <motion.li layout key={`tie-${group.rank}`} className="flex flex-col gap-3 rounded-3xl border-[3px] border-grape bg-grape/10 p-3">
              <p className="flex items-center gap-1.5 font-display text-lg leading-none text-grape">
                <Equal className="size-5" strokeWidth={3.5} aria-hidden />
                {t.remote.results.tiedFor(t.common.ordinal(group.rank), group.teams.length)}
              </p>
              <ol className="flex flex-col gap-3">{group.teams.map(row)}</ol>
            </motion.li>
          ) : (
            group.teams.map(row)
          ),
        )}
      </ol>
      <div className="flex flex-wrap gap-2.5">
        {unplaced.length > 0 && picked.size > 0 && (
          <Button variant="plain" size="sm" onClick={restLast}>
            <Users className="size-4" strokeWidth={3} />
            {t.remote.results.restLast}
          </Button>
        )}
        {picked.size > 0 && (
          <Button variant="plain" size="sm" onClick={() => setPicked(new Map())}>
            <RotateCcw className="size-4" strokeWidth={3} />
            {t.remote.results.clearPlaces}
          </Button>
        )}
        {onCancel && (
          <Button variant="plain" size="sm" onClick={onCancel}>
            {t.common.cancel}
          </Button>
        )}
      </div>
      {unplaced.length > 0 && <p className="text-sm font-semibold text-ink-soft">{t.remote.results.everyTeamNeedsPlace}</p>}
      <Button
        variant="go"
        size="lg"
        block
        disabled={busy || unplaced.length > 0}
        onClick={() => onSave([...ranks].map(([teamId, rank]) => ({ teamId, rank })))}
      >
        <Check className="size-6" strokeWidth={3.5} />
        {t.remote.results.save}
      </Button>
    </div>
  );
}
