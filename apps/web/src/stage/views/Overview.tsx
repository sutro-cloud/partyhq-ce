import { CHECKPOINT_RANKING_INFO, GAME_TYPE_INFO, SCENES, defaultPlayMode, isElimination, type Game, type GameVideo } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { formatDuration } from '../../lib/text.ts';
import { lineup } from '../../api/queries.ts';
import { AvatarStack, TeamBadge } from '../../ui/Avatar.tsx';
import { cn } from '../../ui/cn.ts';
import { Chip, Panel } from '../../ui/Panel.tsx';
import { ControlledVideo } from '../ControlledVideo.tsx';
import { InstagramEmbed } from '../InstagramEmbed.tsx';
import type { GameViewProps, StateOf } from '../Stage.tsx';
import { prefetchHeads } from '../heads.ts';
import { AUTO_SCROLL_MASK, useAutoScroll } from '../useAutoScroll.ts';

/** Longer rules get smaller type so they still fit the panel; short ones go as big as the screen allows. Returns a share of the screen's short side. */
export function instructionScale(text: string): number {
  const length = text.length;
  if (length < 140) return 5.4;
  if (length < 300) return 4.4;
  if (length < 520) return 3.6;
  return 2.9;
}

export function GameVideoPlayer({ video, className }: { video: GameVideo; className?: string }) {
  if (video.kind === 'youtube') {
    const params = new URLSearchParams({ rel: '0', playsinline: '1' });
    return (
      <iframe
        className={cn('aspect-video w-full bg-ink', className)}
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?${params}`}
        title="How to play"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      />
    );
  }
  if (video.kind === 'instagram') return <InstagramEmbed instagramId={video.instagramId} className={cn('mx-auto h-[34rem] w-full max-w-sm', className)} />;
  return <video className={cn('aspect-video w-full bg-ink', className)} src={video.url} controls playsInline />;
}

export function GameFacts({ game, tv = false }: { game: Game; tv?: boolean }) {
  const scene = SCENES[game.scene];
  const chip = tv ? 'gap-[1vmin] border-[0.4vmin] px-[2.2vmin] py-[0.9vmin] text-[3vmin] font-display font-normal' : 'font-display text-base font-normal';
  return (
    <>
      <Chip className={cn(chip, 'bg-gold')}>
        <span aria-hidden>{GAME_TYPE_INFO[game.type].emoji}</span>
        {game.type === 'stopwatch'
          ? `Stopwatch · up to ${formatDuration(game.durationSec)}`
          : game.type === 'guess'
            ? `Guess the word · ${formatDuration(game.durationSec)} per team`
            : game.type === 'roundrobin'
              ? `Round robin · ${formatDuration(game.durationSec)} per match`
              : game.type === 'hotpotato'
                ? 'Hot potato · last team standing'
                : game.type === 'randomaction'
                  ? 'Random action · last team standing'
                  : formatDuration(game.durationSec)}
      </Chip>
      {game.type !== 'roundrobin' && !isElimination(game.type) && game.playMode !== defaultPlayMode(game.type) && (
        <Chip className={chip}>{game.playMode === 'turns' ? '👤 One team at a time' : '👥 All teams at once'}</Chip>
      )}
      {game.ranking === 'first-loses' && !isElimination(game.type) && <Chip className={cn(chip, 'bg-cranberry text-white')}>{CHECKPOINT_RANKING_INFO['first-loses'].label}</Chip>}
      <Chip className={chip}>
        <span aria-hidden>{scene.emoji}</span>
        {scene.label}
      </Chip>
    </>
  );
}

const NO_SCROLL = { current: null };

export function OverviewView({ state, show, tv, game }: GameViewProps<StateOf<'overview'>>) {
  const full = Boolean(game.video) && state.video.fullscreen;
  const number = show.games.findIndex((g) => g.id === game.id) + 1;
  const instructions = game.instructions.trim() || 'The host will explain this one!';
  // On the TV nobody can scroll, so long rules scroll themselves. Phones scroll by touch.
  const rulesRef = useRef<HTMLParagraphElement>(null);
  useAutoScroll(tv ? rulesRef : NO_SCROLL, `${game.id}:${instructions}`);
  // The game's characters are next on screen: load their heads now, not when the countdown starts.
  const castUrls = lineup(show, game)
    .flatMap((r) => r.players.map((p) => p.avatarUrl ?? p.photoUrl))
    .join(' ');
  useEffect(() => prefetchHeads(castUrls.split(' ')), [castUrls]);

  if (!tv) {
    return (
      <Panel className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Chip className="bg-ink text-cream">Up next · Game {number}</Chip>
          <GameFacts game={game} />
        </div>
        <div>
          <h2 className="text-4xl text-pumpkin-deep">{game.name}</h2>
          {game.tagline && <p className="mt-1 text-lg font-semibold text-ink-soft">{game.tagline}</p>}
        </div>
        <p className="text-xl leading-snug font-semibold whitespace-pre-line">{instructions}</p>
        {game.video && <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />}
      </Panel>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col gap-[2.2vmin] px-[5vmin] pt-[3vmin] pb-[3.5vmin]">
      <motion.header
        className={cn('flex shrink-0 flex-col items-center text-center', full && 'hidden')}
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
      >
        <span className="rounded-full border-[0.4vmin] border-ink bg-ink px-[2.4vmin] py-[0.7vmin] font-display text-[2.8vmin] text-cream">
          Game {number} of {show.games.length}
        </span>
        <h1 className="mt-[1vmin] text-[11vmin] text-gold ink-outline">{game.name}</h1>
        {game.tagline && <p className="mt-[0.8vmin] font-display text-[4.2vmin] text-cream ink-outline-thin">{game.tagline}</p>}
      </motion.header>

      <div className="flex min-h-0 flex-1 items-stretch gap-[3vmin]">
        <motion.div
          className={cn('flex min-w-0 flex-1', full && 'hidden')}
          initial={{ x: -80, opacity: 0, rotate: -2 }}
          animate={{ x: 0, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.12 }}
        >
          <div className="flex min-h-0 flex-1 flex-col rounded-[3.5vmin] border-[0.55vmin] border-ink bg-cream px-[4vmin] py-[3vmin] shadow-[0_1.1vmin_0_0_var(--color-ink)]">
            <h2 className="shrink-0 text-[3.4vmin] text-pumpkin-deep">How to play</h2>
            <p
              ref={rulesRef}
              className="mt-[1.2vmin] min-h-0 flex-1 overflow-y-auto leading-[1.22] font-semibold whitespace-pre-line no-scrollbar"
              style={{ fontSize: `clamp(1.25rem, ${instructionScale(instructions)}vmin, 8rem)`, maskImage: AUTO_SCROLL_MASK }}
            >
              {instructions}
            </p>
          </div>
        </motion.div>
        {game.video && (
          <motion.div
            className={cn('flex shrink-0 items-center', full ? 'absolute inset-0 z-50 bg-black' : 'w-[46%]')}
            initial={{ x: 80, opacity: 0, rotate: 2 }}
            animate={{ x: 0, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.2 }}
          >
            <div className={cn('overflow-hidden bg-ink', full ? 'size-full' : 'w-full rounded-[3.5vmin] border-[0.55vmin] border-ink shadow-[0_1.1vmin_0_0_var(--color-ink)]')}>
              <ControlledVideo video={game.video} control={state.video} className={full ? 'size-full' : 'aspect-video w-full'} />
            </div>
          </motion.div>
        )}
      </div>

      <footer className={cn('flex shrink-0 flex-wrap items-center justify-center gap-[1.6vmin]', full && 'hidden')}>
        <GameFacts game={game} tv />
        {lineup(show, game).map(({ team, players }) => (
          <span key={team.id} className="inline-flex items-center gap-[0.8vmin]">
            <TeamBadge team={team} className="border-[0.4vmin] px-[2.2vmin] py-[0.9vmin] text-[3vmin]" />
            {game.participants && <AvatarStack players={players} color={team.color} size="5vmin" max={6} />}
          </span>
        ))}
      </footer>
    </div>
  );
}
