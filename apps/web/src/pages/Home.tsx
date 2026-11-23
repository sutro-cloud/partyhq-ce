import { Sparkles, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useLive } from '../api/live.ts';
import { lineup, useShow } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { ordinal } from '../lib/text.ts';
import { Stage } from '../stage/Stage.tsx';
import { StandingsList } from '../stage/Standings.tsx';
import { Avatar, TeamBadge } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { Empty } from '../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../ui/Panel.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';
import { AvatarStudio } from './AvatarStudio.tsx';
import { ReactionBar } from './ReactionBar.tsx';

export function HomePage() {
  const self = useSelf();
  const show = useShow();
  const { connected, state } = useLive();
  const upNext =
    state &&
    (state.phase === 'overview' || state.phase === 'playing' || state.phase === 'paused' || state.phase === 'turn' || state.phase === 'potato' || state.phase === 'action');
  const liveGame = show && upNext ? show.gameById.get(state.gameId) : undefined;
  const knockedOut = (state?.phase === 'potato' || state?.phase === 'action') && state.outs.some((o) => o.playerId === self.id);
  const playingNow = !knockedOut && Boolean(show && liveGame && lineup(show, liveGame).some((r) => r.players.some((p) => p.id === self.id)));
  const team = self.teamId ? show?.teamById.get(self.teamId) : undefined;
  const standing = team ? show?.standings.find((s) => s.team.id === team.id) : undefined;
  const scored = (show?.results.length ?? 0) > 0;
  const [editing, setEditing] = useState(false);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <header className="flex items-center justify-between gap-2">
        <Wordmark className="justify-start text-3xl" />
        <div className="flex shrink-0 items-center gap-2">
          <Chip className={connected ? 'bg-leaf' : 'bg-oat'} title={connected ? 'Live' : 'Reconnecting'}>
            {connected ? <Wifi className="size-4" strokeWidth={3} /> : <WifiOff className="size-4" strokeWidth={3} />}
            {connected ? 'Live' : 'Offline'}
          </Chip>
        </div>
      </header>

      <Panel className="relative flex items-center gap-4 overflow-hidden">
        <div className="absolute inset-y-0 left-0 w-24 border-r-[3px] border-ink" style={{ background: team?.color ?? '#f3e2c3' }} aria-hidden />
        <button type="button" onClick={() => setEditing(true)} aria-label="Edit your character" className="relative shrink-0 rounded-full active:scale-95">
          <Avatar player={self} color={team?.color} size="7rem" />
          <span className="absolute -right-1 -bottom-1 flex size-9 items-center justify-center rounded-full border-[3px] border-ink bg-gold shadow-hard-sm">
            <Sparkles className="size-5" strokeWidth={2.75} />
          </span>
        </button>
        <div className="relative flex min-w-0 flex-col items-start gap-1.5">
          <h2 className="max-w-full truncate text-3xl">{self.name}</h2>
          {team ? <TeamBadge team={team} /> : <Chip className="bg-oat">No team yet</Chip>}
          {!self.avatarUrl && (
            <Button variant="grape" size="sm" onClick={() => setEditing(true)}>
              <Sparkles className="size-4" strokeWidth={3} />
              Make your character
            </Button>
          )}
          {liveGame && (
            <Chip className={playingNow ? 'bg-leaf' : 'bg-oat'}>
              {knockedOut ? `You're out of ${liveGame.name}` : playingNow ? `You're up in ${liveGame.name}!` : `Sitting out ${liveGame.name}`}
            </Chip>
          )}
          {standing && scored && (
            <p className="font-semibold text-ink-soft">
              {ordinal(standing.place)} place · {standing.points} pts
            </p>
          )}
        </div>
      </Panel>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Your character">
        <AvatarStudio player={self} team={team} />
      </Sheet>

      <section className="flex flex-col gap-2.5">
        <SectionTitle>Happening now</SectionTitle>
        <Stage />
      </section>

      <ReactionBar />

      <section className="flex flex-col gap-2.5">
        <SectionTitle>Standings</SectionTitle>
        {show && show.standings.length > 0 ? (
          <Panel>
            <StandingsList standings={show.standings} highlightTeamId={team?.id} />
          </Panel>
        ) : (
          <Empty emoji="🪑" title="No teams yet">
            The host is still picking teams.
          </Empty>
        )}
      </section>
    </div>
  );
}
