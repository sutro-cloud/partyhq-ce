import { motion } from 'motion/react';
import { useShow } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { useT } from '../i18n/index.ts';
import { textOn } from '../lib/color.ts';
import { moodForPlace, wearingMood } from '../stage/moods.ts';
import { PlaceMark, tieSplitText } from '../stage/Standings.tsx';
import { AvatarStack } from '../ui/Avatar.tsx';
import { cn } from '../ui/cn.ts';
import { Empty, Loading } from '../ui/misc.tsx';
import { Chip, SectionTitle } from '../ui/Panel.tsx';

export function LeaderboardPage() {
  const t = useT();
  const show = useShow();
  const self = useSelf();
  if (!show) return <Loading />;
  const played = show.games.filter((game) => show.scoredGameIds.has(game.id));
  const scored = played.length > 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-end justify-between gap-2">
        <SectionTitle className="text-4xl">{t.leaderboard.title}</SectionTitle>
        <Chip>{t.leaderboard.playedOf(played.length, show.games.length)}</Chip>
      </div>
      {show.standings.length === 0 && (
        <Empty emoji="🏆" title={t.leaderboard.noTeamsTitle}>
          {t.leaderboard.noTeamsBody}
        </Empty>
      )}
      <ol className="flex flex-col gap-3">
        {show.standings.map((row, i) => {
          const mood = moodForPlace(row.place, scored);
          const players = (show.rosters.find((r) => r.team.id === row.team.id)?.players ?? []).map((p) => wearingMood(p, mood));
          const wins = show.winsByTeam.get(row.team.id) ?? [];
          return (
            <motion.li
              layout
              key={row.team.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24, delay: i * 0.05 }}
              className={cn(
                'overflow-hidden rounded-[1.75rem] border-[3px] border-ink bg-cream shadow-hard',
                self.teamId === row.team.id && 'ring-4 ring-gold',
              )}
            >
              <div
                className="flex items-center gap-2 border-b-[3px] border-ink px-3 py-2 font-display text-2xl leading-none"
                style={{ background: row.team.color, color: textOn(row.team.color) }}
              >
                <PlaceMark place={row.place} className="text-3xl" />
                <span aria-hidden>{row.team.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{row.team.name}</span>
                <span className="rounded-full border-[2.5px] border-ink bg-paper px-3 py-1 text-ink tabular-nums">{t.common.points(row.points)}</span>
              </div>
              <div className="flex flex-col gap-2 p-3">
                <AvatarStack players={players} color={row.team.color} size="3rem" max={7} />
                {row.decidedBy && <p className="text-sm font-semibold text-ink-soft">⚖️ {tieSplitText(t, row.decidedBy).long}</p>}
                {wins.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5" aria-label={t.leaderboard.gamesWon}>
                    {wins.map((game) => (
                      <li
                        key={game.id}
                        className="flex items-center gap-1.5 rounded-full border-[2.5px] border-ink bg-gold py-0.5 pe-3 ps-0.5 font-display text-base leading-none shadow-hard-sm"
                        title={t.leaderboard.wonGame(game.name)}
                      >
                        <span className="flex size-7 items-center justify-center rounded-full border-2 border-ink bg-paper text-base" aria-hidden>
                          {game.emoji}
                        </span>
                        <span aria-hidden>🏆</span>
                        <span className="max-w-36 truncate">{game.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {played.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {played.map((game) => (
                      <li key={game.id}>
                        <Chip className="px-2.5 py-1">
                          <span aria-hidden>{game.emoji}</span>
                          <span className="max-w-28 truncate">{game.name}</span>
                          <span className="font-display tabular-nums">+{row.pointsByGame.get(game.id) ?? 0}</span>
                        </Chip>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
