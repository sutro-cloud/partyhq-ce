import { pointTies, type Game, type PlayerId, type Standing } from '@playgiving/shared';
import { Play, Scale } from 'lucide-react';
import { useState } from 'react';
import { applySnapshot } from '../../api/live.ts';
import { lineup, useApi, type Show } from '../../api/queries.ts';
import { TeamBadge } from '../../ui/Avatar.tsx';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote } from '../../ui/fields.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useT, type Catalog } from '../../i18n/index.ts';
import { RosterToggles } from './Lineup.tsx';

/** How the standings order a group of teams level on points, for the host deciding whether to play it off. */
function tieNote(group: Standing[], t: Catalog): string {
  const separate = new Set(group.map((s) => s.place)).size === group.length;
  if (!separate) return t.remote.tiebreakers.level;
  if (group.some((s) => s.decidedBy === 'tiebreak')) return t.remote.tiebreakers.settled;
  return t.remote.tiebreakers.countBack;
}

/** Teams level on points, with a way to play each tie off with one of the room's games. Shows once any results are in. */
export function Tiebreakers({ show }: { show: Show }) {
  const t = useT();
  const [tied, setTied] = useState<Standing[] | null>(null);
  const ties = show.results.length > 0 ? pointTies(show.standings) : [];
  if (ties.length === 0) return null;
  return (
    <div className="flex flex-col gap-2.5 rounded-3xl border-[3px] border-ink bg-oat p-3">
      <p className="flex items-center gap-2 font-display text-lg leading-none">
        <Scale className="size-5" strokeWidth={2.75} />
        {t.remote.tiebreakers.tiedOnPoints}
      </p>
      {ties.map((group) => (
        <div key={group[0]!.points} className="flex flex-col gap-2 rounded-2xl border-2 border-ink/30 bg-paper p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {group.map((standing) => (
              <span key={standing.team.id} className="inline-flex min-w-0 items-center gap-1 font-display text-sm">
                {t.common.ordinal(standing.place)}
                <TeamBadge team={standing.team} size="sm" className="min-w-0" />
              </span>
            ))}
            <span className="ms-auto font-display tabular-nums">{t.common.points(group[0]!.points)}</span>
          </div>
          <p className="text-sm font-semibold text-ink-soft">{tieNote(group, t)}</p>
          <Button variant="gold" size="sm" onClick={() => setTied(group)}>
            {t.remote.tiebreakers.play}
          </Button>
        </div>
      ))}
      <Sheet open={tied !== null} onClose={() => setTied(null)} title={t.remote.tiebreakers.play}>
        {tied && <TiebreakSetup key={tied.map((s) => s.team.id).join()} show={show} tied={tied} onStarted={() => setTied(null)} />}
      </Sheet>
    </div>
  );
}

/** Picks the game that settles a tie, then who plays it from each tied team, and puts it on the TV. */
function TiebreakSetup({ show, tied, onStarted }: { show: Show; tied: Standing[]; onStarted: () => void }) {
  const t = useT();
  const start = useApi('startTiebreak');
  const teamIds = tied.map((s) => s.team.id);
  const rosters = show.rosters.filter((r) => teamIds.includes(r.team.id));
  const [game, setGame] = useState<Game | null>(null);
  const [chosen, setChosen] = useState<Set<PlayerId>>(new Set());
  const toggle = (ids: PlayerId[], on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  // Starts from the game's own lineup on the tied teams; the host adjusts it.
  const pick = (picked: Game) => {
    setGame(picked);
    setChosen(new Set(lineup(show, picked).flatMap((r) => (teamIds.includes(r.team.id) ? r.players.map((p) => p.id) : []))));
  };
  const missing = rosters.filter((r) => !r.players.some((p) => chosen.has(p.id)));

  if (!game) {
    return (
      <div className="flex flex-col gap-2.5">
        <p className="font-semibold text-ink-soft">{t.remote.tiebreakers.whichGame}</p>
        <ul className="flex flex-col gap-2">
          {show.games.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => pick(g)}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-[3px] border-ink bg-paper px-3 py-2 text-start shadow-hard-sm active:translate-y-[2px] active:shadow-none"
              >
                <span className="text-3xl" aria-hidden>
                  {g.emoji}
                </span>
                <span className="min-w-0 flex-1 truncate font-display text-xl leading-tight">{g.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-2xl border-[3px] border-ink bg-gold px-3 py-2">
        <span className="text-3xl" aria-hidden>
          {game.emoji}
        </span>
        <span className="min-w-0 flex-1 truncate font-display text-xl leading-tight">{game.name}</span>
        <Button variant="plain" size="sm" onClick={() => setGame(null)}>
          {t.remote.tiebreakers.change}
        </Button>
      </div>
      <p className="font-semibold text-ink-soft">{t.remote.tiebreakers.whoPlays}</p>
      <RosterToggles rosters={rosters} chosen={chosen} toggle={toggle} />
      {missing.length > 0 && (
        <p className="text-sm font-semibold text-cranberry">
          {missing.some((r) => r.players.length === 0)
            ? t.remote.tiebreakers.pickSomeoneEmpty(missing.map((r) => r.team.name))
            : t.remote.tiebreakers.pickSomeone(missing.map((r) => r.team.name))}
        </p>
      )}
      <Button
        variant="go"
        block
        disabled={start.isPending || missing.length > 0}
        onClick={() =>
          start.mutate(
            { body: { gameId: game.id, teamIds, participants: rosters.flatMap((r) => r.players.filter((p) => chosen.has(p.id)).map((p) => p.id)) } },
            {
              onSuccess: (snapshot) => {
                applySnapshot(snapshot);
                onStarted();
              },
            },
          )
        }
      >
        <Play className="size-5" strokeWidth={3} fill="currentColor" />
        {t.remote.tiebreakers.putOnTv}
      </Button>
      <ErrorNote error={start.error} />
    </div>
  );
}
