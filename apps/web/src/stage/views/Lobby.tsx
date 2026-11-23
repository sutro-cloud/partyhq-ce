import { motion } from 'motion/react';
import { useLive } from '../../api/live.ts';
import type { Game } from '@playgiving/shared';
import type { Roster } from '../../api/queries.ts';
import { textOn } from '../../lib/color.ts';
import { MEDALS, ordinal } from '../../lib/text.ts';
import { Avatar, AvatarStack } from '../../ui/Avatar.tsx';
import { Sunburst } from '../../ui/Backdrop.tsx';
import { cn } from '../../ui/cn.ts';
import { Empty } from '../../ui/misc.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { Wordmark } from '../../ui/Wordmark.tsx';
import { moodForPlace, wearingMood } from '../moods.ts';
import type { StateOf, ViewProps } from '../Stage.tsx';

function WaitingDots() {
  return (
    <span className="inline-flex gap-[0.18em] pl-[0.1em]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="inline-block" animate={{ y: ['0%', '-35%', '0%'] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }}>
          .
        </motion.span>
      ))}
    </span>
  );
}

function joinAddress(): string | null {
  const { hostname, host } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1' ? null : host;
}

type RosterFit = { avatar: number; font: number; lines: 1 | 2; cell: number };

const AVATAR_SIZES = [15, 13, 11.5, 10, 9, 8, 7, 6, 5.2];
const ROSTER_GAP = { x: 1.6, y: 1 };

/**
 * Picks the biggest avatars (all numbers in vmin) that let the largest team fit a card body.
 * Full two-line names win over bigger faces; one-line names are the fallback for a packed house.
 */
function fitRoster(players: number, bodyW: number, bodyH: number): RosterFit {
  const count = Math.max(1, players);
  for (const lines of [2, 1] as const) {
    for (const avatar of AVATAR_SIZES) {
      const font = Math.min(2.6, Math.max(1.9, avatar * 0.24));
      const cell = Math.max(avatar + 1.5, font * (lines === 2 ? 4.2 : 4.6));
      const rowH = avatar + 0.4 + lines * font * 1.12;
      for (let cols = 1; cols <= count; cols++) {
        const rows = Math.ceil(count / cols);
        const fitsWide = cols * cell + (cols - 1) * ROSTER_GAP.x <= bodyW;
        const fitsTall = rows * rowH + (rows - 1) * ROSTER_GAP.y <= bodyH;
        if (fitsWide && fitsTall) return { avatar, font, lines, cell };
      }
    }
  }
  return { avatar: 4.5, font: 1.9, lines: 1, cell: 8 };
}

function TvRosterCard({ roster, standing, wins, index, fit }: { roster: Roster; standing?: { place: number; points: number }; wins: Game[]; index: number; fit: RosterFit }) {
  const { team } = roster;
  // Once a game is scored (`standing` is set), each face matches the team's place.
  const mood = standing ? moodForPlace(standing.place, true) : 'happy';
  const players = roster.players.map((player) => wearingMood(player, mood));
  return (
    <motion.div
      initial={{ opacity: 0, y: 60, rotate: index % 2 === 0 ? -3 : 3 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.15 + index * 0.08 }}
      className="flex min-h-0 flex-col overflow-hidden rounded-[3vmin] border-[0.5vmin] border-ink bg-cream shadow-[0_1vmin_0_0_var(--color-ink)]"
    >
      <header
        className="flex shrink-0 items-center justify-center gap-[1.2vmin] border-b-[0.5vmin] border-ink px-[2vmin] py-[1.1vmin] font-display text-[3.8vmin] leading-none"
        style={{ background: team.color, color: textOn(team.color) }}
      >
        <span aria-hidden>{team.emoji}</span>
        <span className="min-w-0 truncate">{team.name}</span>
      </header>
      <div
        className="flex min-h-0 flex-1 flex-wrap content-center items-start justify-center p-[1.6vmin]"
        style={{ columnGap: `${ROSTER_GAP.x}vmin`, rowGap: `${ROSTER_GAP.y}vmin` }}
      >
        {players.length === 0 && <p className="text-[2.6vmin] text-ink-soft">No players yet</p>}
        {players.map((player) => (
          <div key={player.id} className="flex flex-col items-center gap-[0.4vmin]" style={{ width: `${fit.cell}vmin` }}>
            <Avatar player={player} color={team.color} size={`${fit.avatar}vmin`} />
            <span className={cn('w-full text-center leading-[1.12] font-semibold', fit.lines === 2 ? 'line-clamp-2' : 'truncate')} style={{ fontSize: `${fit.font}vmin` }}>
              {player.name}
            </span>
          </div>
        ))}
      </div>
      {standing && (
        <footer className="flex shrink-0 items-center justify-center gap-[1vmin] border-t-[0.4vmin] border-ink bg-paper py-[0.8vmin] font-display text-[2.8vmin] leading-none">
          {MEDALS[standing.place - 1] && <span aria-hidden>{MEDALS[standing.place - 1]}</span>}
          <span>
            {ordinal(standing.place)} place · {standing.points} pts
          </span>
          {wins.map((game) => (
            <span
              key={game.id}
              className="flex size-[3.6vmin] items-center justify-center rounded-full border-[0.35vmin] border-ink bg-gold text-[2vmin]"
              title={`Won ${game.name}`}
              aria-label={`Won ${game.name}`}
            >
              {game.emoji}
            </span>
          ))}
        </footer>
      )}
    </motion.div>
  );
}

/** Card body size in vmin on a 16:9 screen, from the fixed heights around the grid. */
function cardBody(columns: number, cardRows: number, scored: boolean): { w: number; h: number } {
  const gridH = cardRows > 1 ? 68.5 : 64.3;
  return {
    w: (177.8 - 10 - 2.5 * (columns - 1)) / columns - 4.2,
    h: (gridH - 2.5 * (cardRows - 1)) / cardRows - 10.7 - (scored ? 4.8 : 0),
  };
}

export function LobbyView({ show, tv }: ViewProps<StateOf<'lobby'>>) {
  const { settings, rosters, standings, results } = show;
  // With the remote open, the host is here and choosing; otherwise the room is waiting for them.
  const waiting = useLive().hostHere ? 'The host is picking the next game' : 'Waiting for the host';
  const address = joinAddress();
  const moodOf = (teamId: string) => {
    const standing = standings.find((s) => s.team.id === teamId);
    return standing ? moodForPlace(standing.place, results.length > 0) : 'happy';
  };

  if (!tv) {
    return (
      <Panel className="flex flex-col items-center gap-3 text-center">
        <Wordmark className="text-4xl" />
        <p className="font-display text-xl text-ink-soft">
          {waiting}
          <WaitingDots />
        </p>
        {rosters.length > 0 && (
          <ul className="flex w-full flex-col gap-2">
            {rosters.map(({ team, players }) => (
              <li
                key={team.id}
                className="flex items-center gap-2 rounded-full border-[2.5px] border-ink py-1 pr-3 pl-1"
                style={{ background: team.color, color: textOn(team.color) }}
              >
                <AvatarStack players={players.map((p) => wearingMood(p, moodOf(team.id)))} color={team.color} size="2.25rem" max={5} />
                <span className="min-w-0 flex-1 truncate text-right font-display text-lg">
                  {team.emoji} {team.name}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    );
  }

  const scored = results.length > 0;
  const columns = rosters.length <= 4 ? Math.max(1, rosters.length) : Math.ceil(rosters.length / 2);
  const cardRows = Math.max(1, Math.ceil(rosters.length / columns));
  const body = cardBody(columns, cardRows, scored);
  const fit = fitRoster(Math.max(0, ...rosters.map((r) => r.players.length)), body.w, body.h);
  return (
    <div className="absolute inset-0 flex flex-col items-center gap-[2.5vmin] px-[5vmin] pt-[3vmin] pb-[3.5vmin]">
      <Sunburst className="opacity-70" />
      <Wordmark className={cn('relative shrink-0', cardRows > 1 || settings.eventTitle.length > 16 ? 'text-[10vmin]' : 'text-[14vmin]')} />
      <div className="relative grid min-h-0 w-full flex-1 auto-rows-fr gap-[2.5vmin]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {rosters.length === 0 && (
          <div className="self-center justify-self-center text-[3vmin]">
            <Empty emoji="🪑" title="Teams are still being picked" />
          </div>
        )}
        {rosters.map((roster, i) => {
          const standing = scored ? standings.find((s) => s.team.id === roster.team.id) : undefined;
          return <TvRosterCard key={roster.team.id} roster={roster} standing={standing} wins={show.winsByTeam.get(roster.team.id) ?? []} index={i} fit={fit} />;
        })}
      </div>
      <footer className="relative flex shrink-0 items-center gap-[3vmin]">
        <p className="font-display text-[5vmin] text-cream ink-outline">
          {waiting}
          <WaitingDots />
        </p>
        {address && (
          <p className="rounded-full border-[0.45vmin] border-ink bg-gold px-[2.6vmin] py-[1vmin] font-display text-[3.2vmin] shadow-[0_0.7vmin_0_0_var(--color-ink)]">
            📱 Join at <span className="font-sans font-bold">{address}</span>
          </p>
        )}
      </footer>
    </div>
  );
}
