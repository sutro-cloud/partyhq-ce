import { SCENES, gameSong, rankingForGame, type GameId } from '@playgiving/shared';
import { Check, ChevronLeft, ChevronRight, Clapperboard, Music } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { lineup, useShow } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { formatDuration } from '../lib/text.ts';
import { GameFacts, GameVideoPlayer } from '../stage/views/Overview.tsx';
import { PlaceMark } from '../stage/Standings.tsx';
import { TeamBadge } from '../ui/Avatar.tsx';
import { Segmented } from '../ui/fields.tsx';
import { Empty, Loading } from '../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../ui/Panel.tsx';

type Filter = 'all' | 'mine';
const FILTER_KEY = 'games-filter';

/** Remembered on this phone only, so the list opens the way this player left it. */
function useFilter(): [Filter, (filter: Filter) => void] {
  const [filter, setFilter] = useState<Filter>(() => {
    try {
      return localStorage.getItem(FILTER_KEY) === 'mine' ? 'mine' : 'all';
    } catch {
      return 'all';
    }
  });
  const choose = (next: Filter) => {
    setFilter(next);
    try {
      localStorage.setItem(FILTER_KEY, next);
    } catch {
      // Private mode or blocked storage: the choice just lasts until the page closes.
    }
  };
  return [filter, choose];
}

export function GamesPage() {
  const show = useShow();
  const self = useSelf();
  const [filter, setFilter] = useFilter();
  if (!show) return <Loading />;
  // Yours: the games whose lineup has you in it, including the ones everybody plays.
  const mine = new Set(show.games.filter((game) => lineup(show, game).some((r) => r.players.some((p) => p.id === self.id))).map((game) => game.id));
  const games = filter === 'mine' ? show.games.filter((game) => mine.has(game.id)) : show.games;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <SectionTitle className="text-4xl">Games</SectionTitle>
      {show.games.length === 0 ? (
        <Empty emoji="🎲" title="No games yet">
          The host hasn't added any mini games.
        </Empty>
      ) : (
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All games (${show.games.length})` },
            { value: 'mine', label: `My games (${mine.size})` },
          ]}
        />
      )}
      {filter === 'mine' && show.games.length > 0 && mine.size === 0 && (
        <Empty emoji="🪑" title="You're not in any games yet">
          The host picks who plays each game. Check back later, or look at all the games.
        </Empty>
      )}
      <ul className="flex flex-col gap-3">
        {games.map((game, i) => (
          <motion.li key={game.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 22, delay: i * 0.05 }}>
            <Link to={`/games/${game.id}`} className="block active:translate-y-[2px]">
              <Panel className="flex items-center gap-3 p-3">
                <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-gold text-4xl" aria-hidden>
                  {game.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-2xl leading-tight">{game.name}</span>
                  <span className="block truncate text-ink-soft">{game.tagline || SCENES[game.scene].blurb}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                    {game.type !== 'randomaction' && <Chip className="px-2 py-0.5">{formatDuration(game.durationSec)}</Chip>}
                    {game.video && <Clapperboard className="size-4" aria-label="Has a video" />}
                    {gameSong(game, show.settings) && <Music className="size-4" aria-label="Has music" />}
                    {filter === 'all' && mine.has(game.id) && <Chip className="bg-gold px-2 py-0.5">You play</Chip>}
                    {show.completedGameIds.has(game.id) && (
                      <Chip className="bg-leaf px-2 py-0.5">
                        <Check className="size-3.5" strokeWidth={3.5} />
                        Played
                      </Chip>
                    )}
                  </span>
                </span>
                <ChevronRight className="size-6 shrink-0" strokeWidth={3} />
              </Panel>
            </Link>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

export function GameDetailPage() {
  const { id } = useParams();
  const show = useShow();
  if (!show) return <Loading />;
  const game = show.gameById.get(id as GameId);
  if (!game) {
    return (
      <Empty emoji="🫥" title="Game not found">
        <Link to="/games" className="font-semibold underline">
          Back to games
        </Link>
      </Empty>
    );
  }
  const ranking = rankingForGame(game.id, show.teams, show.results, show.settings.pointsByRank);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <Link to="/games" className="inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline">
        <ChevronLeft className="size-6" strokeWidth={3.5} />
        All games
      </Link>
      <Panel className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <GameFacts game={game} />
        </div>
        <div>
          <h1 className="text-4xl text-pumpkin-deep">{game.name}</h1>
          {game.tagline && <p className="mt-1 text-lg font-semibold text-ink-soft">{game.tagline}</p>}
        </div>
        <p className="text-xl leading-snug font-semibold whitespace-pre-line">{game.instructions.trim() || 'The host will explain this one!'}</p>
        {game.video && <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />}
      </Panel>
      {ranking.length > 0 && (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-2xl">How it went</h2>
          <ol className="flex flex-col gap-2">
            {ranking.map((row) => (
              <li key={row.team.id} className="flex items-center gap-2 text-xl">
                <PlaceMark place={row.rank} />
                <TeamBadge team={row.team} className="min-w-0" />
                <span className="ml-auto font-display tabular-nums">+{row.points}</span>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  );
}
