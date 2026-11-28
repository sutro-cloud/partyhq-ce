import { gameUnderway } from '@playgiving/shared';
import { Sparkles, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useLive } from '../api/live.ts';
import { lineup, liveGame, useShow } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { useT } from '../i18n/index.ts';
import { Stage } from '../stage/Stage.tsx';
import { MySettingsButton } from './MySettings.tsx';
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
  const t = useT();
  const self = useSelf();
  const show = useShow();
  const { connected, state } = useLive();
  const upNext = state && (state.phase === 'overview' || gameUnderway(state));
  const upNextGame = show && upNext ? liveGame(show, state) : undefined;
  // Whatever game the TV is on, from its overview through its results.
  const onNow = show && state && 'gameId' in state ? liveGame(show, state) : undefined;
  const knockedOut = (state?.phase === 'potato' || state?.phase === 'action') && state.outs.some((o) => o.playerId === self.id);
  const playingNow = !knockedOut && Boolean(show && upNextGame && lineup(show, upNextGame).some((r) => r.players.some((p) => p.id === self.id)));
  const team = self.teamId ? show?.teamById.get(self.teamId) : undefined;
  const roster = show?.rosters.find((r) => r.team.id === self.teamId);
  // You first, then the rest as the team lists them.
  const myTeam = roster && { team: roster.team, players: [...roster.players].sort((a, b) => Number(b.id === self.id) - Number(a.id === self.id)) };
  const standing = team ? show?.standings.find((s) => s.team.id === team.id) : undefined;
  const scored = (show?.results.length ?? 0) > 0;
  const [editing, setEditing] = useState(false);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3 sm:gap-5">
      <header className="flex items-center justify-between gap-2">
        <Wordmark className="justify-start text-2xl sm:text-3xl" />
        <div className="flex shrink-0 items-center gap-2">
          <Chip className={connected ? 'bg-leaf' : 'bg-oat'} title={connected ? t.home.live : t.home.reconnecting}>
            {connected ? <Wifi className="size-4" strokeWidth={3} /> : <WifiOff className="size-4" strokeWidth={3} />}
            {connected ? t.home.live : t.home.offline}
          </Chip>
        </div>
      </header>

      <section className="flex items-center gap-3">
        <button type="button" onClick={() => setEditing(true)} aria-label={t.home.editCharacter} className="shrink-0 rounded-full active:scale-95">
          <Avatar player={self} color={team?.color} size="4.5rem" className="shadow-hard-sm" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <div className="flex w-full min-w-0 items-center gap-2">
            <h2 className="ink-outline min-w-0 truncate text-3xl leading-tight text-cream">{self.name}</h2>
            <MySettingsButton className="ms-auto" />
          </div>
          {team ? <TeamBadge team={team} size="sm" className="shadow-hard-sm" /> : <Chip className="bg-oat">{t.home.noTeamYet}</Chip>}
          {!self.avatarUrl && (
            <Button variant="grape" size="sm" onClick={() => setEditing(true)}>
              <Sparkles className="size-4" strokeWidth={3} />
              {t.home.makeCharacter}
            </Button>
          )}
          {upNextGame && (
            <Chip className={playingNow ? 'bg-leaf' : 'bg-oat'}>
              {knockedOut ? t.home.knockedOut(upNextGame.name) : playingNow ? t.home.playingNow(upNextGame.name) : t.home.sittingOut(upNextGame.name)}
            </Chip>
          )}
          {standing && scored && (
            <Chip>{t.home.standing(t.common.ordinal(standing.place), t.common.points(standing.points))}</Chip>
          )}
        </div>
      </section>

      <Sheet open={editing} onClose={() => setEditing(false)} title={t.home.characterTitle}>
        <AvatarStudio player={self} team={team} />
      </Sheet>

      <ReactionBar />

      <CelebrateCard />

      <section className="flex flex-col gap-2.5">
        <SectionTitle>{t.home.standings}</SectionTitle>
        {show && show.standings.length > 0 ? (
          <Panel>
            <StandingsList standings={show.standings} highlightTeamId={team?.id} />
          </Panel>
        ) : (
          <Empty emoji="🪑" title={t.home.noTeamsTitle}>
            {t.home.noTeamsBody}
          </Empty>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <SectionTitle>{t.home.happeningNow}</SectionTitle>
          {onNow && (
            <Chip className="bg-gold font-display text-base">
              {onNow.emoji} {onNow.name}
            </Chip>
          )}
        </div>
        <Stage />
      </section>

      {myTeam && myTeam.players.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <SectionTitle>{t.home.myTeam}</SectionTitle>
            <TeamBadge team={myTeam.team} />
          </div>
          {/* Faces and names, so a guest can find their teammates across the room. */}
          <Panel className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-x-2 gap-y-3 p-3">
            {myTeam.players.map((player) => (
              <div key={player.id} className="flex min-w-0 flex-col items-center gap-1">
                <Avatar player={player} color={myTeam.team.color} size="3.5rem" />
                <span className="w-full truncate text-center text-sm font-semibold leading-tight">{player.name}</span>
                {player.id === self.id && <span className="-mt-1 text-xs font-semibold text-ink-soft">{t.home.you}</span>}
              </div>
            ))}
          </Panel>
        </section>
      )}
    </div>
  );
}
