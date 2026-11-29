import { REACTIONS, type ReactionKind } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Roster } from '../api/queries.ts';
import { useT, type Catalog } from '../i18n/index.ts';
import type { Mood } from './moods.ts';

/** A player saying something in the lobby: which face they pull, what they say, and where their face sits on the screen. */
export type Chat = { id: number; playerId: string; kind: ReactionKind; text: string; x: number; y: number };

/** One player speaks every CHAT_EVERY_MS; a bubble leaves well before the next, so two never overlap. */
const CHAT_EVERY_MS = 6000;
const SHOW_MS = 3800;
const FIRST_CHAT_MS = 1800;

/** What a team feels like saying, by where it stands: winners gloat, the rest grumble. */
const KINDS_BY_MOOD: Record<Mood, ReactionKind[]> = {
  happy: ['cheer', 'laugh', 'flex', 'taunt', 'dance', 'shock', 'love'],
  cheer: ['cheer', 'flex', 'taunt', 'dance', 'love', 'laugh'],
  flex: ['flex', 'taunt', 'cheer', 'shock', 'laugh'],
  sad: ['sad', 'cry', 'shock', 'taunt', 'love'],
};

const sample = <T,>(items: readonly T[]): T | undefined => items[Math.floor(Math.random() * items.length)];

/** `{team}` is the speaker's team, `{rival}` a player on another team, `{rivalTeam}` another team. */
function say(t: Catalog, kind: ReactionKind, roster: Roster, rosters: Roster[]): string {
  const others = rosters.filter((r) => r.team.id !== roster.team.id);
  const rival = sample(others.flatMap((r) => r.players));
  const rivalTeam = sample(others)?.team;
  const lines = t.stage.chatter[kind].filter((line) => (!line.includes('{rival}') || rival) && (!line.includes('{rivalTeam}') || rivalTeam));
  return (sample(lines) ?? t.reactions[kind].line)
    .replace('{team}', roster.team.name)
    .replace('{rival}', rival?.name ?? '')
    .replace('{rivalTeam}', rivalTeam?.name ?? '');
}

/** Loads a face before it is shown, so the avatar never flashes empty while it swaps. */
async function preload(url: string | undefined) {
  if (!url) return;
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => undefined);
}

/**
 * Keeps the TV lobby lively: every six seconds a random player pulls one of their reaction faces and
 * says something, one at a time. `faces` holds each player's face element, so their bubble sits
 * right above it.
 */
export function useLobbyChatter(rosters: Roster[], moodOf: (teamId: string) => Mood, root: RefObject<HTMLElement | null>) {
  const t = useT();
  const faces = useRef(new Map<string, HTMLElement>());
  const [chats, setChats] = useState<Chat[]>([]);
  const latest = useRef({ rosters, moodOf, t });
  latest.current = { rosters, moodOf, t };

  useEffect(() => {
    let alive = true;
    let nextId = 0;
    const active = new Set<string>();
    const recent: string[] = [];
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (run: () => void, ms: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        run();
      }, ms);
      timers.add(timer);
    };

    const start = async () => {
      const { rosters, moodOf, t } = latest.current;
      const everyone = rosters.flatMap((roster) => roster.players.map((player) => ({ player, roster })));
      if (active.size > 0) return;
      const pick = sample(everyone.filter(({ player }) => !active.has(player.id) && !recent.includes(player.id)));
      if (!pick) return;
      const { player, roster } = pick;
      const kinds = KINDS_BY_MOOD[moodOf(roster.team.id)];
      const drawn = kinds.filter((kind) => player.reactionFaces[kind]);
      const kind = sample(drawn.length > 0 ? drawn : kinds)!;
      active.add(player.id);
      recent.push(player.id);
      if (recent.length > Math.min(6, Math.floor(everyone.length / 2))) recent.shift();

      await preload(player.reactionFaces[kind]);
      const face = faces.current.get(player.id)?.getBoundingClientRect();
      const box = root.current?.getBoundingClientRect();
      if (!alive || !face || !box) return void active.delete(player.id);
      const chat: Chat = {
        id: nextId++,
        playerId: player.id,
        kind,
        text: say(t, kind, roster, rosters),
        x: face.left + face.width / 2 - box.left,
        y: face.top - box.top,
      };
      setChats((current) => [...current, chat]);
      later(() => {
        active.delete(player.id);
        setChats((current) => current.filter((c) => c.id !== chat.id));
      }, SHOW_MS);
    };

    const tick = () => {
      void start();
      later(tick, CHAT_EVERY_MS);
    };
    later(tick, FIRST_CHAT_MS);
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [root]);

  const faceRef = (playerId: string) => (el: HTMLElement | null) => {
    if (el) faces.current.set(playerId, el);
    else faces.current.delete(playerId);
  };
  return { chats, faceRef };
}

const EDGE_VMIN = 1.5;

/** A comic bubble above a face, nudged sideways to stay on screen with its tail still pointing at the face. */
function Bubble({ chat }: { chat: Chat }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.offsetParent;
    if (!el || !parent) return;
    const edge = (Math.min(window.innerWidth, window.innerHeight) / 100) * EDGE_VMIN;
    const half = el.offsetWidth / 2;
    const max = parent.clientWidth - edge;
    setShift(chat.x - half < edge ? edge - (chat.x - half) : chat.x + half > max ? max - (chat.x + half) : 0);
  }, [chat.x]);

  return (
    <div
      ref={ref}
      className="absolute z-30 w-max max-w-[34vmin]"
      style={{ left: chat.x, top: chat.y, transform: `translate(calc(-50% + ${shift}px), calc(-100% - 1.2vmin))` }}
    >
      <motion.div
        className="relative rounded-[2.5vmin] border-[0.5vmin] border-ink bg-cream px-[2vmin] py-[1vmin] text-center font-display text-[3vmin] leading-tight text-ink shadow-[0_0.7vmin_0_0_var(--color-ink)]"
        style={{ transformOrigin: `calc(50% - ${shift}px) 100%` }}
        initial={{ scale: 0, rotate: -6 }}
        animate={{ scale: 1, rotate: 0 }}
        exit={{ scale: 0, opacity: 0, transition: { duration: 0.2 } }}
        transition={{ type: 'spring', stiffness: 420, damping: 15 }}
      >
        <span className="line-clamp-2">
          <span className="me-[0.7vmin]">{REACTIONS[chat.kind].emoji}</span>
          {chat.text}
        </span>
        <span
          className="absolute top-full size-[2.4vmin] -translate-x-1/2 -translate-y-[55%] rotate-45 border-r-[0.5vmin] border-b-[0.5vmin] border-ink bg-cream"
          style={{ left: `calc(50% - ${shift}px)` }}
          aria-hidden
        />
      </motion.div>
    </div>
  );
}

export function ChatterBubbles({ chats }: { chats: Chat[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30" aria-hidden>
      <AnimatePresence>
        {chats.map((chat) => (
          <Bubble key={chat.id} chat={chat} />
        ))}
      </AnimatePresence>
    </div>
  );
}
