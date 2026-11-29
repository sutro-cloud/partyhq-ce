import type { Game, GameId, Player, PlayerId, Team } from '@playgiving/shared';
import { Check, ChevronRight, Users } from 'lucide-react';
import { Fragment, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { lineup, type Show } from '../api/queries.ts';
import { useT } from '../i18n/index.ts';
import { textOn } from '../lib/color.ts';
import { Avatar, TeamBadge } from '../ui/Avatar.tsx';
import { cn } from '../ui/cn.ts';

type Picked = { gameId: GameId; playerId: PlayerId | null };

/**
 * Who plays what, at a glance: a row for each game and a column for each team, with the faces of that team's players
 * in the game, or one "All" when the whole team plays. Tapping a game or a face names it under the row.
 */
export function GamesGrid({ show, games, self }: { show: Show; games: Game[]; self: Player }) {
  const t = useT();
  const [picked, setPicked] = useState<Picked | null>(null);
  const teams = show.rosters.filter((roster) => roster.players.length > 0);
  const number = new Map(show.games.map((game, i) => [game.id, i + 1]));
  // The same columns for the header and every row, so they line up. They share the screen's width, down to a minimum;
  // past that (many teams on a phone) the grid scrolls sideways.
  const columns: CSSProperties = { gridTemplateColumns: `3rem repeat(${teams.length}, minmax(0, 1fr))` };
  const minWidth = `calc(3rem + ${teams.length} * 5.25rem + ${teams.length + 1} * 0.25rem + 0.75rem)`;
  const pick = (next: Picked) => setPicked(picked?.gameId === next.gameId && picked.playerId === next.playerId ? null : next);

  return (
    <div className="flex flex-col gap-2">
      <p className="ps-1 text-sm font-semibold text-cream ink-outline-thin">{t.games.grid.hint}</p>
      <div className="overflow-x-auto rounded-[1.5rem] border-[3px] border-ink bg-cream shadow-hard">
        <div style={{ minWidth }}>
          <div className="grid items-stretch gap-1 border-b-[3px] border-ink bg-oat p-1.5" style={columns}>
            <span className="sticky start-0 z-10 -my-1.5 -ms-1.5 bg-oat" />
            {teams.map(({ team }) => (
              <span
                key={team.id}
                className="flex min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 py-1 font-display text-sm leading-tight"
                style={{ background: team.color, color: textOn(team.color) }}
              >
                <span aria-hidden>{team.emoji}</span>
                <span className="truncate">{team.name}</span>
              </span>
            ))}
          </div>
          {games.map((game, i) => {
            // The caller lists games still to play first; a divider marks where the played ones start.
            const divider = game.completed && i > 0 && !games[i - 1]!.completed;
            const rosters = new Map(lineup(show, game).map((roster) => [roster.team.id, roster.players]));
            const here = picked?.gameId === game.id ? picked : null;
            const player = here?.playerId ? show.players.find((p) => p.id === here.playerId) : undefined;
            return (
              <Fragment key={game.id}>
                {divider && (
                  <div className="border-b-2 border-ink/10 bg-oat px-3 py-1.5">
                    <span className="sticky start-3 flex w-max items-center gap-2 font-display text-sm text-ink-soft">
                      <Check className="size-4" strokeWidth={3.5} aria-hidden />
                      {t.games.playedSection}
                    </span>
                  </div>
                )}
                <div className="grid items-center gap-1 border-b-2 border-ink/10 bg-cream p-1.5" style={columns}>
                  {/* Pinned, so the game stays in view while many teams scroll sideways under it. */}
                  <span className="sticky start-0 z-10 -my-1.5 -ms-1.5 bg-cream py-1.5 ps-1.5">
                    <button
                      type="button"
                      aria-label={game.name}
                      aria-pressed={here !== null && here.playerId === null}
                      onClick={() => pick({ gameId: game.id, playerId: null })}
                      className={cn(
                        'relative flex size-11 items-center justify-center rounded-xl border-2 text-2xl',
                        here && here.playerId === null ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/40 bg-paper',
                        game.completed && 'opacity-50',
                      )}
                    >
                      <span aria-hidden>{game.emoji}</span>
                      <span
                        className="absolute -end-1.5 -bottom-1.5 flex min-w-4 items-center justify-center rounded-full border-[1.5px] border-ink bg-cream px-0.5 font-sans text-[0.65rem] leading-tight font-bold tabular-nums"
                        aria-hidden
                      >
                        {number.get(game.id)}
                      </span>
                    </button>
                  </span>
                  {teams.map(({ team, players: everyone }) => (
                    <TeamCell
                      key={team.id}
                      team={team}
                      players={rosters.get(team.id) ?? []}
                      whole={everyone.length}
                      self={self}
                      played={game.completed}
                      picked={here?.playerId ?? null}
                      onPick={(playerId) => pick({ gameId: game.id, playerId })}
                    />
                  ))}
                </div>
                {here && (
                  <div role="status" className="border-b-2 border-ink/10 bg-paper px-3 py-2 text-sm font-semibold">
                    {/* Pinned to the left edge too, so it stays in view however far the grid has scrolled. */}
                    <div className="sticky start-3 flex w-max max-w-[calc(100vw-5rem)] flex-wrap items-center gap-x-3 gap-y-1">
                      {player ? (
                        <>
                          <Avatar player={player} color={player.teamId ? show.teamById.get(player.teamId)?.color : undefined} size="1.75rem" />
                          <span className="font-display text-base">{player.id === self.id ? t.celebrate.you : player.name}</span>
                          {player.teamId && show.teamById.get(player.teamId) && <TeamBadge team={show.teamById.get(player.teamId)!} size="sm" />}
                        </>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1 font-display text-base">
                            <span className="text-ink-soft tabular-nums">{number.get(game.id)}. </span>
                            {game.name}
                          </span>
                          <Link
                            to={`/games/${game.id}`}
                            className="inline-flex min-h-10 items-center gap-0.5 font-display text-base text-pumpkin-deep underline"
                          >
                            {t.games.grid.viewDetails}
                            <ChevronRight className="size-4 rtl:-scale-x-100" strokeWidth={3} />
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** One team's players in one game: their faces, "All" when the whole team plays, a dash when none do. */
function TeamCell({
  team,
  players,
  whole,
  self,
  played,
  picked,
  onPick,
}: {
  team: Team;
  players: Player[];
  whole: number;
  self: Player;
  played: boolean;
  picked: PlayerId | null;
  onPick: (playerId: PlayerId) => void;
}) {
  const t = useT();
  // A played game's cells are faded, as its badge is.
  const faded = played && 'opacity-50';
  if (players.length === 0)
    return (
      <span className={cn('text-center font-display text-ink-soft/50', faded)} aria-label={t.games.grid.nobody(team.name)}>
        –
      </span>
    );
  if (players.length === whole) {
    return (
      <span
        className={cn(
          'flex items-center justify-center gap-1 justify-self-center rounded-full border-2 border-ink px-2.5 py-1 font-display text-sm leading-none',
          faded,
        )}
        style={{ background: team.color, color: textOn(team.color) }}
        aria-label={t.games.grid.wholeTeam(team.name)}
      >
        <Users className="size-3.5" strokeWidth={3} aria-hidden />
        {t.games.grid.all}
      </span>
    );
  }
  return (
    <span className={cn('flex flex-wrap items-center justify-center gap-0.5', faded)}>
      {players.map((player) => (
        <button
          key={player.id}
          type="button"
          aria-label={player.name}
          aria-pressed={picked === player.id}
          onClick={() => onPick(player.id)}
          className={cn('rounded-full', picked === player.id && 'ring-[3px] ring-ink', player.id === self.id && picked !== player.id && 'ring-[3px] ring-gold')}
        >
          <Avatar player={player} color={team.color} size="1.75rem" />
        </button>
      ))}
    </span>
  );
}
