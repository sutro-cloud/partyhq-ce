import type { Roster } from '../api/queries.ts';
import { Avatar, TeamBadge } from '../ui/Avatar.tsx';
import { cn } from '../ui/cn.ts';

/**
 * Who is playing, team by team, where the TV shows the game's animation. The animation is the TV's
 * alone: a phone drawing it would spend its battery on a card nobody is watching.
 */
export function PhoneLineup({ rosters, className }: { rosters: Roster[]; className?: string }) {
  return (
    <div className={cn('flex flex-wrap content-center items-center justify-center gap-x-4 gap-y-2.5 px-3', className)}>
      {rosters.map(({ team, players }) => (
        <div key={team.id} className="flex min-w-0 flex-col items-center gap-1">
          <div className="flex -space-x-2.5">
            {players.map((player) => (
              <Avatar key={player.id} player={player} color={team.color} size="2.25rem" />
            ))}
          </div>
          <TeamBadge team={team} size="sm" />
        </div>
      ))}
    </div>
  );
}
