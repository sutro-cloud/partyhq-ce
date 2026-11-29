import { REACTIONS, type LiveState, type Player, type Reaction, type ReactionKind, type ReactionMove, type Team } from '@playgiving/shared';
import { AnimatePresence, motion, type TargetAndTransition } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { onReaction } from '../api/live.ts';
import { lineup, liveGame, type Show } from '../api/queries.ts';
import { useT } from '../i18n/index.ts';
import { sounds } from '../lib/audio.ts';
import { HeadCanvas } from './HeadCanvas.tsx';

const SHOW_MS = 4500;
const LANES = [12, 31, 50, 69, 88];

type Shown = { reaction: Reaction; player: Player; team: Team | undefined; lane: number };

export const MOVES: Record<ReactionMove, TargetAndTransition> = {
  hop: { y: ['0vmin', '-7vmin', '0vmin', '-7vmin', '0vmin', '-4vmin', '0vmin'], transition: { duration: 1.6, delay: 0.35 } },
  spin: { rotateY: [0, 360, 720], transition: { duration: 1.4, delay: 0.35, ease: 'easeInOut' } },
  shake: { rotate: [0, -14, 14, -14, 14, -8, 8, 0], transition: { duration: 1.2, delay: 0.35 } },
  dance: {
    rotate: [-12, 12, -12, 12, -12, 12, 0],
    y: ['0vmin', '-2.5vmin', '0vmin', '-2.5vmin', '0vmin', '-2.5vmin', '0vmin'],
    transition: { duration: 2, delay: 0.35 },
  },
  droop: { y: ['0vmin', '2vmin', '1.6vmin', '2vmin', '1.6vmin', '2vmin', '0vmin'], rotate: [0, 8, 6, 8, 6, 8, 0], transition: { duration: 2.4, delay: 0.35 } },
};

/** The player's reaction face if they have one, in front of the body like in the game scenes. A cut-out bust is drawn larger, as there. */
function ReactingHead({ player, kind, color }: { player: Player; kind: ReactionKind; color: string }) {
  const [cutout, setCutout] = useState(true);
  return (
    <HeadCanvas
      url={player.reactionFaces[kind] ?? player.avatarUrl ?? player.photoUrl}
      name={player.name}
      color={color}
      onBaked={(head) => setCutout(head.cutout)}
      className={cutout ? 'relative z-20 -mb-[2.4vmin] size-[20vmin]' : 'relative z-20 -mb-[2.5vmin] size-[16vmin]'}
    />
  );
}

/** Players in the running game react inside the scene, so the overlay leaves them out. */
function inScene(state: LiveState, show: Show): Set<string> {
  if (state.phase !== 'playing' && state.phase !== 'paused') return new Set();
  const game = liveGame(show, state);
  return new Set(game ? lineup(show, game).flatMap((r) => r.players.map((p) => p.id)) : []);
}

/** The TV's reaction overlay: each reaction pops a player's character up from the bottom to act it out. */
export function ReactionLayer({ state, show }: { state: LiveState; show: Show }) {
  const t = useT();
  const [shown, setShown] = useState<Shown[]>([]);
  const latest = useRef({ state, show });
  latest.current = { state, show };

  useEffect(() => {
    let nextLane = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = onReaction((reaction) => {
      const { state, show } = latest.current;
      if (inScene(state, show).has(reaction.playerId)) return;
      const player = show.players.find((p) => p.id === reaction.playerId);
      if (!player) return;
      sounds.pop();
      setShown((current) => {
        const busy = new Set(current.map((s) => s.lane));
        const lane = LANES.findIndex((_, i) => !busy.has((nextLane + i) % LANES.length));
        const chosen = lane === -1 ? nextLane % LANES.length : (nextLane + lane) % LANES.length;
        nextLane = chosen + 1;
        const entry = { reaction, player, team: player.teamId ? show.teamById.get(player.teamId) : undefined, lane: chosen };
        return [...current.filter((s) => s.lane !== chosen), entry];
      });
      const timer = setTimeout(() => {
        timers.delete(timer);
        setShown((current) => current.filter((s) => s.reaction.id !== reaction.id));
      }, SHOW_MS);
      timers.add(timer);
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-[60] overflow-hidden" aria-live="polite">
      <AnimatePresence>
        {shown.map(({ reaction, player, team, lane }) => {
          const info = REACTIONS[reaction.kind];
          const color = team?.color ?? '#f3e2c3';
          return (
            <motion.div
              key={reaction.id}
              className="absolute bottom-0 flex flex-col items-center"
              style={{ left: `${LANES[lane]}%`, x: '-50%' }}
              initial={{ y: '110%' }}
              animate={{ y: '0%' }}
              exit={{ y: '120%', transition: { duration: 0.35 } }}
              transition={{ type: 'spring', stiffness: 260, damping: 15 }}
            >
              <motion.div
                className="mb-[1.2vmin] max-w-[30vmin] rounded-[2.5vmin] border-[0.5vmin] border-ink bg-cream px-[2.2vmin] py-[1.2vmin] text-center font-display text-[3.4vmin] leading-tight text-ink shadow-[0_0.8vmin_0_0_var(--color-ink)]"
                initial={{ scale: 0, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 14, delay: 0.25 }}
              >
                <span className="me-[0.8vmin] text-[4.2vmin]" aria-hidden>
                  {info.emoji}
                </span>
                {reaction.text ?? t.reactions[reaction.kind].line}
              </motion.div>
              <motion.div className="flex flex-col items-center" style={{ transformPerspective: 600 }} animate={MOVES[info.move]}>
                <ReactingHead player={player} kind={reaction.kind} color={color} />
                <div className="relative z-10 h-[11vmin] w-[14vmin] rounded-t-[5.5vmin] border-[0.5vmin] border-b-0 border-ink" style={{ background: color }} />
                <span className="absolute bottom-[1.5vmin] z-20 rounded-full border-[0.4vmin] border-ink bg-cream px-[1.6vmin] py-[0.4vmin] font-display text-[2.6vmin] text-ink">
                  {player.name}
                </span>
              </motion.div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
