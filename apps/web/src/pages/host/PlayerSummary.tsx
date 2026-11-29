import type { Game, GameId, Player, PlayerId, Team } from '@playgiving/shared';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { lineup, type Show } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { Avatar, TeamBadge } from '../../ui/Avatar.tsx';
import { cn } from '../../ui/cn.ts';
import { Chip } from '../../ui/Panel.tsx';

/** Each player's games, in play order, by the same rule the TV and remote use for who plays. */
function gamesByPlayer(show: Show): Map<PlayerId, Game[]> {
  const byPlayer = new Map<PlayerId, Game[]>();
  for (const game of show.games) {
    for (const { players } of lineup(show, game)) {
      for (const player of players) byPlayer.set(player.id, [...(byPlayer.get(player.id) ?? []), game]);
    }
  }
  return byPlayer;
}

function PlayerRow({ player, team, games, number }: { player: Player; team: Team | undefined; games: Game[]; number: Map<GameId, number> }) {
  const t = useT();
  const [picked, setPicked] = useState<GameId | null>(null);
  const shown = games.find((game) => game.id === picked);
  return (
    <li className="flex flex-col gap-1.5 py-2.5">
      <div className="flex items-center gap-2.5">
        <Avatar player={player} color={team?.color} size="2.5rem" />
        <span className="min-w-0 flex-1 truncate font-display text-lg leading-tight">{player.name}</span>
        <span className="shrink-0 text-sm font-semibold text-ink-soft tabular-nums">{t.adminGames.summary.gameCount(games.length)}</span>
      </div>
      {games.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 ps-[3.125rem]">
          {games.map((game) => (
            <li key={game.id}>
              <button
                type="button"
                aria-label={game.name}
                aria-pressed={picked === game.id}
                title={game.name}
                onClick={() => setPicked(picked === game.id ? null : game.id)}
                className={cn(
                  'relative flex size-9 items-center justify-center rounded-xl border-2 text-lg',
                  picked === game.id ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/40 bg-paper',
                  game.completed && picked !== game.id && 'opacity-45',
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
            </li>
          ))}
        </ul>
      )}
      {shown && (
        <p className="flex flex-wrap items-center gap-1.5 ps-[3.125rem] text-sm font-semibold" role="status">
          <span className="text-ink-soft tabular-nums">{number.get(shown.id)}.</span>
          {shown.name}
          {shown.completed && (
            <Chip className="gap-1 bg-leaf px-2 py-0 text-xs">
              <Check className="size-3" strokeWidth={3.5} />
              {t.adminGames.played}
            </Chip>
          )}
        </p>
      )}
    </li>
  );
}

/**
 * Every player, by team, with a badge for each game they play: a glance at who is in what. Tapping a badge names the
 * game; played games are faded.
 */
export function PlayerSummary({ show }: { show: Show }) {
  const t = useT();
  const byPlayer = gamesByPlayer(show);
  const number = new Map(show.games.map((game, i) => [game.id, i + 1]));
  const unassigned = show.players.filter((player) => !player.teamId || !show.teamById.has(player.teamId));
  const groups = [...show.rosters.map(({ team, players }) => ({ key: team.id, team, players })), { key: 'none', team: undefined, players: unassigned }].filter(
    (g) => g.players.length > 0,
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-ink-soft">{t.adminGames.summary.hint}</p>
      {groups.map(({ key, team, players }) => (
        <section key={key} className="flex flex-col">
          {team ? <TeamBadge team={team} size="sm" className="self-start" /> : <h3 className="text-lg text-ink-soft">{t.teams.unassigned}</h3>}
          <ul className="divide-y-2 divide-ink/10">
            {players.map((player) => (
              <PlayerRow key={player.id} player={player} team={team} games={byPlayer.get(player.id) ?? []} number={number} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
