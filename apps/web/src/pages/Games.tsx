import { rankingForGame, type GameId } from '@playgiving/shared';
import { Check, ChevronLeft, ChevronRight, Grid3x3, LayoutList } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { lineup, useShow } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { useT } from '../i18n/index.ts';
import { GameFacts, GameVideoPlayer, Lineup } from '../stage/views/Overview.tsx';
import { PlaceMark } from '../stage/Standings.tsx';
import { TeamBadge } from '../ui/Avatar.tsx';
import { Segmented } from '../ui/fields.tsx';
import { Empty, Loading } from '../ui/misc.tsx';
import { cn } from '../ui/cn.ts';
import { Chip, Panel, SectionTitle } from '../ui/Panel.tsx';
import { GamesGrid } from './GamesGrid.tsx';

type Filter = 'all' | 'mine';
/** A list of games, or the grid of who plays in each. */
type View = 'list' | 'grid';

/** A choice remembered on this phone only, so the tab opens the way this player left it. */
function useRemembered<T extends string>(key: string, values: readonly T[], fallback: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      return values.find((v) => v === stored) ?? fallback;
    } catch {
      return fallback;
    }
  });
  const choose = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Private mode or blocked storage: the choice just lasts until the page closes.
    }
  };
  return [value, choose];
}

const VIEWS = { list: LayoutList, grid: Grid3x3 } as const;

/** Between the games still to play and the ones already played. */
function PlayedDivider({ className }: { className?: string }) {
  const t = useT();
  return (
    <li className={cn('flex list-none items-center gap-2 pt-1 font-display text-sm text-cream ink-outline-thin', className)}>
      <Check className="size-4" strokeWidth={3.5} aria-hidden />
      {t.games.playedSection}
      <span className="h-0.5 flex-1 rounded-full bg-cream/50" aria-hidden />
    </li>
  );
}

/** A game row's chips: smaller on a phone, where the row is narrow. */
const ROW_CHIP = 'gap-1 px-2 py-0.5 text-xs sm:text-sm';

export function GamesPage() {
  const t = useT();
  const show = useShow();
  const self = useSelf();
  const [filter, setFilter] = useRemembered<Filter>('games-filter', ['all', 'mine'], 'all');
  const [view, setView] = useRemembered<View>('games-view', ['list', 'grid'], 'list');
  if (!show) return <Loading />;
  // Yours: the games whose lineup has you in it, including the ones everybody plays.
  const mine = new Set(show.games.filter((game) => lineup(show, game).some((r) => r.players.some((p) => p.id === self.id))).map((game) => game.id));
  const chosen = filter === 'mine' ? show.games.filter((game) => mine.has(game.id)) : show.games;
  // Still to play first, then the played ones under a divider, so what's next is at the top.
  const games = [...chosen.filter((game) => !game.completed), ...chosen.filter((game) => game.completed)];
  const firstPlayed = chosen.some((game) => !game.completed) ? games.find((game) => game.completed) : undefined;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle className="text-4xl">{t.games.title}</SectionTitle>
        {show.games.length > 0 && (
          <div className="flex shrink-0 rounded-full border-[2.5px] border-ink bg-oat p-0.5" role="radiogroup" aria-label={t.games.viewLabel}>
            {(['list', 'grid'] as const).map((option) => {
              const Icon = VIEWS[option];
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={view === option}
                  onClick={() => setView(option)}
                  className={cn(
                    'flex min-h-10 items-center gap-1 rounded-full px-3 font-display text-sm',
                    view === option ? 'bg-ink text-cream' : 'text-ink-soft',
                  )}
                >
                  <Icon className="size-4" strokeWidth={2.75} aria-hidden />
                  {option === 'list' ? t.games.viewList : t.games.viewGrid}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {show.games.length === 0 ? (
        <Empty emoji="🎲" title={t.games.noneTitle}>
          {t.games.noneBody}
        </Empty>
      ) : (
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t.games.filterAll(show.games.length) },
            { value: 'mine', label: t.games.filterMine(mine.size) },
          ]}
        />
      )}
      {filter === 'mine' && show.games.length > 0 && mine.size === 0 && (
        <Empty emoji="🪑" title={t.games.notInAnyTitle}>
          {t.games.notInAnyBody}
        </Empty>
      )}
      {view === 'grid' && games.length > 0 && <GamesGrid show={show} games={games} self={self} />}
      {view === 'list' && (
        <ul className="flex flex-col gap-2.5 sm:gap-3">
          {games.map((game, i) => [
            game === firstPlayed && <PlayedDivider key="played" />,
            <motion.li
              key={game.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22, delay: i * 0.05 }}
            >
              <Link to={`/games/${game.id}`} className="block active:translate-y-[2px]">
                {/* Small on a phone, so the name and the description get the width; each may take two lines there. */}
                <Panel className="flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-gold text-2xl sm:size-16 sm:rounded-2xl sm:border-[3px] sm:text-4xl"
                    aria-hidden
                  >
                    {game.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-display text-lg leading-tight sm:truncate sm:text-2xl">{game.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1 text-xs font-semibold sm:gap-1.5 sm:text-sm">
                      {game.type !== 'randomaction' && <Chip className={ROW_CHIP}>{t.common.duration(game.durationSec)}</Chip>}
                      {filter === 'all' && mine.has(game.id) && <Chip className={cn(ROW_CHIP, 'bg-gold')}>{t.games.youPlay}</Chip>}
                      {show.completedGameIds.has(game.id) && (
                        <Chip className={cn(ROW_CHIP, 'bg-leaf')}>
                          <Check className="size-3 sm:size-3.5" strokeWidth={3.5} />
                          {t.games.played}
                        </Chip>
                      )}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 sm:size-6 rtl:-scale-x-100" strokeWidth={3} />
                </Panel>
              </Link>
            </motion.li>,
          ])}
        </ul>
      )}
    </div>
  );
}

export function GameDetailPage() {
  const t = useT();
  const { id } = useParams();
  const show = useShow();
  if (!show) return <Loading />;
  const game = show.gameById.get(id as GameId);
  if (!game) {
    return (
      <Empty emoji="🫥" title={t.games.notFoundTitle}>
        <Link to="/games" className="font-semibold underline">
          {t.games.backToGames}
        </Link>
      </Empty>
    );
  }
  const ranking = rankingForGame(game.id, show.teams, show.results, show.settings.pointsByRank);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <Link to="/games" className="inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline">
        <ChevronLeft className="size-6" strokeWidth={3.5} />
        {t.games.allGames}
      </Link>
      <Panel className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <GameFacts game={game} />
        </div>
        <div>
          <h1 className="text-4xl text-pumpkin-deep">{game.name}</h1>
        </div>
        <p className="text-xl leading-snug font-semibold whitespace-pre-line">{game.instructions.trim() || t.games.hostWillExplain}</p>
        {game.video && <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />}
      </Panel>
      <Panel className="flex flex-col gap-2">
        <h2 className="text-2xl">{t.games.whoIsPlaying}</h2>
        <Lineup show={show} game={game} />
      </Panel>
      {ranking.length > 0 && (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-2xl">{t.games.howItWent}</h2>
          <ol className="flex flex-col gap-2">
            {ranking.map((row) => (
              <li key={row.team.id} className="flex items-center gap-2 text-xl">
                <PlaceMark place={row.rank} />
                <TeamBadge team={row.team} className="min-w-0" />
                <span className="ms-auto font-display tabular-nums">+{row.points}</span>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  );
}
