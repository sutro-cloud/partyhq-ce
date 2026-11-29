import { GAME_TYPE_INFO, SCENES, defaultPlayMode, hasAnimation, isElimination, type Game, type GameVideo } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { lineup, type Show } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { Avatar, TeamBadge } from '../../ui/Avatar.tsx';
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
  const t = useT();
  if (video.kind === 'youtube') {
    const params = new URLSearchParams({ rel: '0', playsinline: '1' });
    return (
      <iframe
        className={cn('aspect-video w-full bg-ink', className)}
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?${params}`}
        title={t.stage.howToPlay}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      />
    );
  }
  if (video.kind === 'instagram') return <InstagramEmbed instagramId={video.instagramId} className={cn('mx-auto h-[34rem] w-full max-w-sm', className)} />;
  return <video className={cn('aspect-video w-full bg-ink', className)} src={video.url} controls playsInline />;
}

export function GameFacts({ game, tv = false }: { game: Game; tv?: boolean }) {
  const t = useT();
  const facts = t.stage.overview.facts;
  const duration = t.common.duration(game.durationSec);
  const scene = SCENES[game.scene];
  const chip = tv ? 'gap-[1vmin] border-[0.4vmin] px-[2.2vmin] py-[0.9vmin] text-[3vmin] font-display font-normal' : 'font-display text-base font-normal';
  return (
    <>
      <Chip className={cn(chip, 'bg-gold')}>
        <span aria-hidden>{GAME_TYPE_INFO[game.type].emoji}</span>
        {game.type === 'stopwatch'
          ? facts.stopwatch(duration)
          : game.type === 'guess'
            ? facts.guess(duration)
            : game.type === 'roundrobin'
              ? facts.roundrobin(duration)
              : game.type === 'hotpotato'
                ? facts.hotpotato
                : game.type === 'randomaction'
                  ? facts.randomaction
                  : duration}
      </Chip>
      {game.type !== 'roundrobin' && !isElimination(game.type) && game.playMode !== defaultPlayMode(game.type) && (
        <Chip className={chip}>{game.playMode === 'turns' ? `👤 ${t.stage.overview.oneTeamAtATime}` : `👥 ${t.stage.overview.allTeamsAtOnce}`}</Chip>
      )}
      {game.ranking === 'first-loses' && !isElimination(game.type) && (
        <Chip className={cn(chip, 'bg-cranberry text-white')}>{t.rankings['first-loses'].label}</Chip>
      )}
      {hasAnimation(game.type, game.playMode) && (
        <Chip className={chip}>
          <span aria-hidden>{scene.emoji}</span>
          {t.scenes[game.scene].label}
        </Chip>
      )}
    </>
  );
}

const NO_SCROLL = { current: null };

/** Who plays for each team. A team playing in full says so instead of showing every face. */
export function Lineup({ show, game, tv = false }: { show: Show; game: Game; tv?: boolean }) {
  const t = useT();
  const teamSize = new Map(show.rosters.map((r) => [r.team.id, r.players.length]));
  return (
    <div className={tv ? 'flex flex-wrap items-stretch justify-center gap-[1.6vmin]' : 'flex flex-col gap-2.5'}>
      {lineup(show, game).map(({ team, players }) => (
        <div
          key={team.id}
          className={cn(
            'flex border-ink bg-cream',
            tv
              ? 'flex-col items-center gap-[1vmin] rounded-[2.4vmin] border-[0.45vmin] px-[1.6vmin] py-[1.2vmin] shadow-[0_0.7vmin_0_0_var(--color-ink)]'
              : 'flex-col items-start gap-2 rounded-2xl border-[3px] p-2.5',
          )}
        >
          <TeamBadge team={team} className={tv ? 'border-[0.4vmin] px-[2.2vmin] py-[0.9vmin] text-[3vmin]' : 'max-w-full'} />
          {players.length === teamSize.get(team.id) ? (
            <p className={cn('flex flex-1 items-center font-display leading-none', tv ? 'text-[2.8vmin]' : 'ps-1 text-lg')}>👥 {t.stage.overview.wholeTeam}</p>
          ) : (
            <div className={tv ? 'flex flex-wrap justify-center gap-x-[1.2vmin] gap-y-[0.8vmin]' : 'flex flex-wrap gap-x-2 gap-y-2'}>
              {players.map((player) => (
                <div key={player.id} className={cn('flex flex-col items-center', tv ? 'w-[9vmin] gap-[0.4vmin]' : 'w-16 gap-1')}>
                  <Avatar player={player} color={team.color} size={tv ? '6vmin' : '3rem'} />
                  <span className={cn('w-full truncate text-center leading-tight font-semibold', tv ? 'text-[2vmin]' : 'text-sm')}>{player.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function OverviewView({ state, show, tv, game }: GameViewProps<StateOf<'overview'>>) {
  const t = useT();
  const full = Boolean(game.video) && state.video.fullscreen;
  const number = show.games.findIndex((g) => g.id === game.id) + 1;
  const tiebreak = state.tiebreak === null ? undefined : show.tiebreakById.get(state.tiebreak);
  const label = tiebreak ? `⚖️ ${t.stage.overview.tiebreakerTied(t.common.points(tiebreak.points))}` : null;
  const instructions = game.instructions.trim() || t.stage.overview.noInstructions;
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
          <Chip className={label ? 'bg-cranberry text-white' : 'bg-ink text-cream'}>{label ?? t.stage.overview.upNext(number)}</Chip>
          <GameFacts game={game} />
        </div>
        <div>
          <h2 className="text-4xl text-pumpkin-deep">{game.name}</h2>
        </div>
        <p className="text-xl leading-snug font-semibold whitespace-pre-line">{instructions}</p>
        {game.video && <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />}
        <h3 className="text-2xl">{t.stage.overview.whosPlaying}</h3>
        <Lineup show={show} game={game} />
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
        <span
          className={cn(
            'rounded-full border-[0.4vmin] border-ink px-[2.4vmin] py-[0.7vmin] font-display text-[2.8vmin]',
            label ? 'bg-cranberry text-white' : 'bg-ink text-cream',
          )}
        >
          {label ?? t.stage.overview.gameNumber(number, show.games.length)}
        </span>
        <h1 className="mt-[1vmin] text-[11vmin] text-gold ink-outline">{game.name}</h1>
      </motion.header>

      <div className="flex min-h-0 flex-1 items-stretch gap-[3vmin]">
        <motion.div
          className={cn('flex min-w-0 flex-1', full && 'hidden')}
          initial={{ x: -80, opacity: 0, rotate: -2 }}
          animate={{ x: 0, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.12 }}
        >
          <div className="flex min-h-0 flex-1 flex-col rounded-[3.5vmin] border-[0.55vmin] border-ink bg-cream px-[4vmin] py-[3vmin] shadow-[0_1.1vmin_0_0_var(--color-ink)]">
            <h2 className="shrink-0 text-[3.4vmin] text-pumpkin-deep">{t.stage.howToPlay}</h2>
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
            <div
              className={cn(
                'overflow-hidden bg-ink',
                full ? 'size-full' : 'w-full rounded-[3.5vmin] border-[0.55vmin] border-ink shadow-[0_1.1vmin_0_0_var(--color-ink)]',
              )}
            >
              <ControlledVideo video={game.video} control={state.video} className={full ? 'size-full' : 'aspect-video w-full'} />
            </div>
          </motion.div>
        )}
      </div>

      <footer className={cn('flex shrink-0 flex-col items-center gap-[1.6vmin]', full && 'hidden')}>
        <div className="flex flex-wrap items-center justify-center gap-[1.6vmin]">
          <GameFacts game={game} tv />
        </div>
        <Lineup show={show} game={game} tv />
      </footer>
    </div>
  );
}
