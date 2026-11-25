import { gameUnderway } from '@playgiving/shared';
import { Sparkles, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useLive } from '../api/live.ts';
import { lineup, useShow } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { ordinal } from '../lib/text.ts';
import { Stage } from '../stage/Stage.tsx';
import { ChangePinButton } from './ChangePin.tsx';
import { StandingsList } from '../stage/Standings.tsx';
import { Avatar, TeamBadge } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { Empty } from '../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../ui/Panel.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';
import { AvatarStudio } from './AvatarStudio.tsx';
import { CelebrateCard } from './Celebrate.tsx';
import { ReactionBar } from './ReactionBar.tsx';

export function HomePage() {
  const self = useSelf();
  const show = useShow();
  const { connected, state } = useLive();
  const upNext = state && (state.phase === 'overview' || gameUnderway(state));
  const liveGame = show && upNext ? show.gameById.get(state.gameId) : undefined;
  const knockedOut = (state?.phase === 'potato' || state?.phase === 'action') && state.outs.some((o) => o.playerId === self.id);
  const playingNow = !knockedOut && Boolean(show && liveGame && lineup(show, liveGame).some((r) => r.players.some((p) => p.id === self.id)));
  const team = self.teamId ? show?.teamById.get(self.teamId) : undefined;
  const standing = team ? show?.standings.find((s) => s.team.id === team.id) : undefined;
  const scored = (show?.results.length ?? 0) > 0;
  const [editing, setEditing] = useState(false);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3 sm:gap-5">
      <header className="flex items-center justify-between gap-2">
        <Wordmark className="justify-start text-2xl sm:text-3xl" />
        <div className="flex shrink-0 items-center gap-2">
          <Chip className={connected ? 'bg-leaf' : 'bg-oat'} title={connected ? 'Live' : 'Reconnecting'}>
            {connected ? <Wifi className="size-4" strokeWidth={3} /> : <WifiOff className="size-4" strokeWidth={3} />}
            {connected ? 'Live' : 'Offline'}
          </Chip>
        </div>
      </header>

      <section className="flex items-center gap-3">
        <button type="button" onClick={() => setEditing(true)} aria-label="Edit your character" className="shrink-0 rounded-full active:scale-95">
          <Avatar player={self} color={team?.color} size="4.5rem" className="shadow-hard-sm" />
        </button>
        <div className="flex min-w-0 flex-col items-start gap-1">
          <h2 className="ink-outline max-w-full truncate text-3xl leading-tight text-cream">{self.name}</h2>
          {team ? <TeamBadge team={team} size="sm" className="shadow-hard-sm" /> : <Chip className="bg-oat">No team yet</Chip>}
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
            <Chip>
              {ordinal(standing.place)} place · {standing.points} pts
            </Chip>
          )}
        </div>
      </section>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Your character">
        <AvatarStudio player={self} team={team} />
      </Sheet>

      <ReactionBar />

      <CelebrateCard />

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

      <section className="flex flex-col gap-2.5">
        <SectionTitle>Happening now</SectionTitle>
        <Stage />
      </section>

      <ChangePinButton />
    </div>
  );
}
