import { motion } from 'motion/react';
import { Fragment, useRef, type Ref } from 'react';
import { REACTIONS, wifiQrText } from '@playgiving/shared';
import { useLive } from '../../api/live.ts';
import type { Game } from '@playgiving/shared';
import type { Roster, Show } from '../../api/queries.ts';
import { textOn } from '../../lib/color.ts';
import { MEDALS, ordinal } from '../../lib/text.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { useBoxVmin } from '../useBoxVmin.ts';
import { Sunburst } from '../../ui/Backdrop.tsx';
import { cn } from '../../ui/cn.ts';
import { Empty } from '../../ui/misc.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { QrCode } from '../../ui/QrCode.tsx';
import { Wordmark } from '../../ui/Wordmark.tsx';
import { ChatterBubbles, useLobbyChatter, type Chat } from '../LobbyChatter.tsx';
import { faceFor, moodForPlace, wearingMood, type Mood } from '../moods.ts';
import { MOVES } from '../ReactionLayer.tsx';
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

const AVATAR_SIZES = [22, 19, 16.5, 14.5, 13.5, 12.5, 11.5, 10.5, 9.5, 8.5, 7.5, 6.5, 5.5];
const ROSTER_GAP = { x: 1.6, y: 1 };
/** The scores footer, in vmin: the place line, then a row of won-game badges once anyone has won. */
const FOOTER = { border: 0.4, padY: 0.7, line: 2.5, gap: 0.6, badge: 3.2 };
/** About how wide a character of a name is, as a share of the font size. */
const CHAR_WIDTH = 0.56;

/**
 * Picks the biggest faces (all numbers in vmin) that let the largest team fit a card body. A name
 * takes one line when the longest one fits on it, which leaves room for bigger faces; two lines
 * only when names are long.
 */
function fitRoster(players: number, longestName: number, bodyW: number, bodyH: number): RosterFit {
  const count = Math.max(1, players);
  for (const avatar of AVATAR_SIZES) {
    const font = Math.min(3.2, Math.max(1.9, avatar * 0.22));
    const cell = avatar + 1.5;
    const lines = longestName * font * CHAR_WIDTH <= cell ? 1 : 2;
    const rowH = avatar + 0.4 + lines * font * 1.12;
    for (let cols = 1; cols <= count; cols++) {
      const rows = Math.ceil(count / cols);
      const fitsWide = cols * cell + (cols - 1) * ROSTER_GAP.x <= bodyW;
      const fitsTall = rows * rowH + (rows - 1) * ROSTER_GAP.y <= bodyH;
      if (fitsWide && fitsTall) return { avatar, font, lines, cell };
    }
  }
  return { avatar: 4.5, font: 1.9, lines: 1, cell: 8 };
}

type CardProps = {
  roster: Roster;
  standing?: { place: number; points: number };
  wins: Game[];
  /** Every card shows the badge row once any team has won, so the cards stay the same height. */
  badgeRow: boolean;
  /** Set on the first card only: its body is measured to size every card's faces. */
  bodyRef?: Ref<HTMLDivElement>;
  index: number;
  fit: RosterFit;
  chats: Chat[];
  faceRef: (playerId: string) => (el: HTMLElement | null) => void;
};

function TvRosterCard({ roster, standing, wins, badgeRow, bodyRef, index, fit, chats, faceRef }: CardProps) {
  const { team } = roster;
  // Once a game is scored (`standing` is set), each face matches the team's place.
  const mood = standing ? moodForPlace(standing.place, true) : 'happy';
  const players = roster.players.map((player) => {
    const chat = chats.find((c) => c.playerId === player.id);
    return { chat, player: chat ? { ...player, avatarUrl: player.reactionFaces[chat.kind] ?? faceFor(player, mood) } : wearingMood(player, mood) };
  });
  return (
    <motion.div
      initial={{ opacity: 0, y: 60, rotate: index % 2 === 0 ? -3 : 3 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.15 + index * 0.08 }}
      className="@container flex min-h-0 flex-col overflow-hidden rounded-[3vmin] border-[0.5vmin] border-ink bg-cream shadow-[0_1vmin_0_0_var(--color-ink)]"
    >
      <header
        className="flex shrink-0 items-center justify-center gap-[1.2vmin] border-b-[0.5vmin] border-ink px-[2vmin] py-[1.1vmin] font-display text-[min(3.8vmin,8.5cqw)] leading-none"
        style={{ background: team.color, color: textOn(team.color) }}
      >
        <span aria-hidden>{team.emoji}</span>
        <span className="min-w-0 truncate">{team.name}</span>
      </header>
      <div
        ref={bodyRef}
        className="flex min-h-0 flex-1 flex-wrap content-center items-start justify-center p-[1.6vmin]"
        style={{ columnGap: `${ROSTER_GAP.x}vmin`, rowGap: `${ROSTER_GAP.y}vmin` }}
      >
        {players.length === 0 && <p className="text-[2.6vmin] text-ink-soft">No players yet</p>}
        {players.map(({ player, chat }) => (
          <div key={player.id} className="flex flex-col items-center gap-[0.4vmin]" style={{ width: `${fit.cell}vmin` }}>
            {/* A chatting player acts out their reaction; the key restarts the move for each new one. */}
            <motion.span
              key={chat?.id ?? 'still'}
              ref={faceRef(player.id)}
              className="block"
              style={{ transformPerspective: 600 }}
              animate={chat ? MOVES[REACTIONS[chat.kind].move] : undefined}
            >
              <Avatar player={player} color={team.color} size={`${fit.avatar}vmin`} />
            </motion.span>
            <span className={cn('w-full text-center leading-[1.12] font-semibold', fit.lines === 2 ? 'line-clamp-2' : 'truncate')} style={{ fontSize: `${fit.font}vmin` }}>
              {player.name}
            </span>
          </div>
        ))}
      </div>
      {standing && (
        <footer
          className="flex shrink-0 flex-col items-center border-ink bg-paper font-display leading-none"
          style={{ borderTopWidth: `${FOOTER.border}vmin`, paddingBlock: `${FOOTER.padY}vmin`, rowGap: `${FOOTER.gap}vmin` }}
        >
          <p className="flex items-center gap-[0.8vmin]" style={{ fontSize: `${FOOTER.line}vmin`, height: `${FOOTER.line}vmin` }}>
            {MEDALS[standing.place - 1] && <span aria-hidden>{MEDALS[standing.place - 1]}</span>}
            {ordinal(standing.place)} place · {standing.points} pts
          </p>
          {badgeRow && (
            <ul className="flex max-w-full items-center justify-center gap-[0.7vmin] overflow-hidden" style={{ height: `${FOOTER.badge}vmin` }} aria-label="Games won">
              {wins.map((game) => (
                <li
                  key={game.id}
                  className="flex shrink-0 items-center justify-center rounded-full border-[0.3vmin] border-ink bg-gold text-[1.8vmin]"
                  style={{ width: `${FOOTER.badge}vmin`, height: `${FOOTER.badge}vmin` }}
                  title={`Won ${game.name}`}
                  aria-label={`Won ${game.name}`}
                >
                  {game.emoji}
                </li>
              ))}
            </ul>
          )}
        </footer>
      )}
    </motion.div>
  );
}

/**
 * How a guest gets in, in the order they need it: the party's Wi-Fi (a phone camera joins from the QR code; the name
 * and password are there to type), then the address to open. Sized by the screen's height and width, so it reads the
 * same on any TV; a value too long for one line wraps rather than being cut off.
 */
function JoinCard({ address, wifiName, wifiPassword }: { address: string | null; wifiName: string; wifiPassword: string }) {
  const rows = [
    wifiName && { icon: '📶', label: 'Wi-Fi', value: wifiName },
    wifiName && wifiPassword && { icon: '🔑', label: 'Password', value: wifiPassword },
    address && { icon: '📱', label: wifiName ? 'Then open' : 'Join at', value: address },
  ].filter((row) => !!row);
  return (
    <div className="flex min-w-0 items-center gap-[0.7em] rounded-[0.8em] border-[0.14em] border-ink bg-paper p-[0.4em] pr-[1em] font-display text-[min(2.3vmin,1.55vw)] leading-tight shadow-[0_0.22em_0_0_var(--color-ink)]">
      {wifiName && <QrCode text={wifiQrText(wifiName, wifiPassword)} label={`Scan to join the Wi-Fi ${wifiName}`} className="size-[5.2em] shrink-0 rounded-[0.3em]" />}
      <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-[0.6em] gap-y-[0.25em]">
        {rows.map((row) => (
          <Fragment key={row.label}>
            <dt className="whitespace-nowrap text-ink-soft">
              <span aria-hidden>{row.icon}</span> {row.label}
            </dt>
            <dd className="max-w-[24em] font-sans font-bold [overflow-wrap:anywhere]">{row.value}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

export function LobbyView({ show, tv }: ViewProps<StateOf<'lobby'>>) {
  const { settings, rosters, standings, results } = show;
  // With the remote open, the host is here and choosing; otherwise the room is waiting for them.
  const waiting = useLive().hostHere ? 'The host is picking the next game' : 'Waiting for the host';
  const address = joinAddress();
  const moodOf = (teamId: string): Mood => {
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
          <ul className="flex w-full flex-col gap-3">
            {rosters.map(({ team, players }) => (
              <li key={team.id} className="overflow-hidden rounded-3xl border-[2.5px] border-ink bg-paper">
                <p className="truncate px-3 py-1.5 font-display text-lg leading-tight" style={{ background: team.color, color: textOn(team.color) }}>
                  {team.emoji} {team.name}
                </p>
                {/* As many faces per row as fit; each grows with the screen, from a small phone to a tablet. */}
                <div className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-x-1 gap-y-2 p-2.5">
                  {players.map((player) => (
                    <div key={player.id} className="flex min-w-0 flex-col items-center gap-1">
                      <Avatar player={wearingMood(player, moodOf(team.id))} color={team.color} size="clamp(3.25rem, 15vw, 5rem)" />
                      <span className="w-full truncate text-center text-sm font-semibold leading-tight">{player.name}</span>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    );
  }

  return <TvLobby show={show} waiting={waiting} address={address} moodOf={moodOf} />;
}

function TvLobby({ show, waiting, address, moodOf }: { show: Show; waiting: string; address: string | null; moodOf: (teamId: string) => Mood }) {
  const { settings, rosters, standings, results } = show;
  const root = useRef<HTMLDivElement>(null);
  const { chats, faceRef } = useLobbyChatter(rosters, moodOf, root);
  const scored = results.length > 0;
  const columns = rosters.length <= 4 ? Math.max(1, rosters.length) : Math.ceil(rosters.length / 2);
  // With teams to show, a smaller title leaves their faces more room.
  const compactTitle = rosters.length > 0 || settings.eventTitle.length > 16;
  const badgeRow = scored && rosters.some((r) => (show.winsByTeam.get(r.team.id)?.length ?? 0) > 0);
  // Cards share one row height and column width, so the first card's body speaks for all of them.
  const [bodyRef, body] = useBoxVmin<HTMLDivElement>();
  const longestName = Math.max(0, ...rosters.flatMap((r) => r.players.map((p) => p.name.length)));
  const fit = fitRoster(Math.max(0, ...rosters.map((r) => r.players.length)), longestName, body.w, body.h);
  return (
    <div ref={root} className="absolute inset-0 flex flex-col items-center gap-[2.5vmin] px-[5vmin] pt-[3vmin] pb-[3.5vmin]">
      <Sunburst className="opacity-70" />
      <Wordmark className={cn('relative shrink-0', compactTitle ? 'text-[min(10vmin,5.6vw)]' : 'text-[min(14vmin,7.8vw)]')} />
      <div className="relative grid min-h-0 w-full flex-1 auto-rows-fr gap-[2.5vmin]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {rosters.length === 0 && (
          <div className="self-center justify-self-center text-[3vmin]">
            <Empty emoji="🪑" title="Teams are still being picked" />
          </div>
        )}
        {rosters.map((roster, i) => {
          const standing = scored ? standings.find((s) => s.team.id === roster.team.id) : undefined;
          return (
            <TvRosterCard
              key={roster.team.id}
              roster={roster}
              standing={standing}
              wins={show.winsByTeam.get(roster.team.id) ?? []}
              badgeRow={badgeRow}
              bodyRef={i === 0 ? bodyRef : undefined}
              index={i}
              fit={fit}
              chats={chats}
              faceRef={faceRef}
            />
          );
        })}
      </div>
      {/* Sized by the screen's width too, so a squarer screen keeps the line from running long; 16:9 looks the same. */}
      <footer className="relative flex max-w-full shrink-0 items-center gap-[min(3vmin,1.7vw)]">
        <p className="shrink-0 font-display text-[min(3.2vmin,1.8vw)] whitespace-nowrap text-cream ink-outline">
          {waiting}
          <WaitingDots />
        </p>
        {(address || settings.wifiName) && <JoinCard address={address} wifiName={settings.wifiName} wifiPassword={settings.wifiPassword} />}
      </footer>
      <ChatterBubbles chats={chats} />
    </div>
  );
}
