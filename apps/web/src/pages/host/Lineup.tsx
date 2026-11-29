import type { Game, PlayerId } from '@playgiving/shared';
import { Check, Users } from 'lucide-react';
import { useState } from 'react';
import { useApi, type Roster, type Show } from '../../api/queries.ts';
import { textOn } from '../../lib/color.ts';
import { Avatar, TeamBadge } from '../../ui/Avatar.tsx';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote } from '../../ui/fields.tsx';
import { useT, type Catalog } from '../../i18n/index.ts';

/** Who plays a game, in words: "Everyone plays" or "3 players". */
export function lineupSummary(game: Game, t: Catalog): string {
  return game.participants ? t.common.players(game.participants.length) : t.remote.lineup.everyone;
}

/** Picks who plays one game: everyone, or players chosen team by team. Saving stores the choice on the game. */
export function LineupPicker({ game, show, onSaved }: { game: Game; show: Show; onSaved?: () => void }) {
  const t = useT();
  const update = useApi('updateGame');
  const [everyone, setEveryone] = useState(game.participants === null);
  const [chosen, setChosen] = useState<Set<PlayerId>>(() => new Set(game.participants ?? show.rosters.flatMap((r) => r.players.map((p) => p.id))));
  const toggle = (ids: PlayerId[], on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const save = () => update.mutate({ params: { id: game.id }, body: { participants: everyone ? null : [...chosen] } }, { onSuccess: () => onSaved?.() });
  const picked = show.rosters.reduce((sum, r) => sum + r.players.filter((p) => chosen.has(p.id)).length, 0);
  // Saved means the picks match the game's lineup, so the button says so instead of asking again.
  const saved = game.participants;
  const changed = everyone ? saved !== null : saved === null || saved.length !== chosen.size || saved.some((id) => !chosen.has(id));

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        aria-pressed={everyone}
        onClick={() => setEveryone(!everyone)}
        className={cn(
          'flex min-h-14 items-center gap-3 rounded-2xl border-[3px] border-ink px-4 text-start font-display text-xl shadow-hard-sm active:translate-y-[2px] active:shadow-none',
          everyone ? 'bg-leaf' : 'bg-paper',
        )}
      >
        <Users className="size-6 shrink-0" strokeWidth={2.75} />
        <span className="flex-1">{t.remote.lineup.everyone}</span>
        <span className={cn('flex size-8 items-center justify-center rounded-full border-[3px] border-ink', everyone ? 'bg-ink text-cream' : 'bg-cream')}>
          {everyone && <Check className="size-5" strokeWidth={4} />}
        </span>
      </button>

      {!everyone && <RosterToggles rosters={show.rosters} chosen={chosen} toggle={toggle} />}

      {changed ? (
        <Button variant="go" block disabled={update.isPending || (!everyone && picked === 0)} onClick={save}>
          <Check className="size-5" strokeWidth={3.5} />
          {update.isPending ? t.common.saving : everyone ? t.remote.lineup.saveEveryone : t.remote.lineup.save(picked)}
        </Button>
      ) : (
        <Button variant="plain" block disabled>
          <Check className="size-5" strokeWidth={3.5} />
          {t.remote.lineup.saved}
        </Button>
      )}
      <ErrorNote error={update.error} />
    </div>
  );
}

/** Each team's players as toggles, with a button to pick or drop the whole team. */
export function RosterToggles({
  rosters,
  chosen,
  toggle,
}: {
  rosters: Roster[];
  chosen: ReadonlySet<PlayerId>;
  toggle: (ids: PlayerId[], on: boolean) => void;
}) {
  const t = useT();
  return (
    <>
      {rosters.map(({ team, players }) => {
        const inTeam = players.filter((p) => chosen.has(p.id)).length;
        const all = players.length > 0 && inTeam === players.length;
        return (
          <section key={team.id} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <TeamBadge team={team} className="min-w-0" />
              <span className="font-semibold text-ink-soft">{t.remote.lineup.teamCount(inTeam, players.length)}</span>
              <Button
                variant={all ? 'plain' : 'gold'}
                size="sm"
                className="ms-auto"
                onClick={() =>
                  toggle(
                    players.map((p) => p.id),
                    !all,
                  )
                }
              >
                {all ? t.remote.lineup.none : t.remote.lineup.all}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {players.map((player) => {
                const on = chosen.has(player.id);
                return (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle([player.id], !on)}
                    className={cn(
                      'flex min-h-12 items-center gap-2 rounded-full border-[3px] border-ink py-1 pe-4 ps-1 font-display text-lg leading-none',
                      on ? 'shadow-hard-sm' : 'bg-paper opacity-60',
                    )}
                    style={on ? { background: team.color, color: textOn(team.color) } : undefined}
                  >
                    <Avatar player={player} color={team.color} size="2.25rem" />
                    {player.name}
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
