import { computeStandings, rankingForGame, tiebreakRanking } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { lineup } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { sounds } from '../../lib/audio.ts';
import { textOn } from '../../lib/color.ts';
import { burst } from '../../lib/confetti.ts';
import { prefersReducedMotion } from '../../lib/hooks.ts';
import { AvatarStack } from '../../ui/Avatar.tsx';
import { Sunburst } from '../../ui/Backdrop.tsx';
import { cn } from '../../ui/cn.ts';
import { Panel } from '../../ui/Panel.tsx';
import type { GameViewProps, StateOf } from '../Stage.tsx';
import { PlaceMark, StandingsList } from '../Standings.tsx';

const REVEAL_STEP_S = 0.85;

export function ResultsView({ state, show, tv, game }: GameViewProps<StateOf<'results'>>) {
  const t = useT();
  const { teams, results, settings, tiebreaks } = show;
  // A tiebreaker scores nothing: its places only reorder the tied teams in the standings.
  const tiebreak = state.tiebreak === null ? undefined : show.tiebreakById.get(state.tiebreak);
  const ranking = useMemo(
    () => (tiebreak ? tiebreakRanking(tiebreak, teams) : rankingForGame(game.id, teams, results, settings.pointsByRank)),
    [tiebreak, game.id, teams, results, settings],
  );
  const before = useMemo(
    () =>
      tiebreak
        ? computeStandings(
            teams,
            results,
            settings.pointsByRank,
            tiebreaks.filter((t) => t.id !== tiebreak.id),
          )
        : computeStandings(
            teams,
            results.filter((r) => r.gameId !== game.id),
            settings.pointsByRank,
            tiebreaks,
          ),
    [tiebreak, game.id, teams, results, tiebreaks, settings],
  );
  const rosters = tiebreak ? lineup(show, game) : show.rosters;
  const title = tiebreak ? t.stage.results.tiebreakerTitle(game.name) : game.name;
  const rankingKey = ranking.map((r) => `${r.team.id}:${r.rank}`).join(',');
  const step = prefersReducedMotion() ? 0 : REVEAL_STEP_S;
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
    if (rankingKey === '') return;
    const id = setTimeout(
      () => {
        setRevealed(true);
        burst(tv ? 0.3 : 0.5, 0.5);
        if (tv) sounds.fanfare();
      },
      (rankingKey.split(',').length * step + 0.3) * 1000,
    );
    return () => clearTimeout(id);
  }, [rankingKey, step, tv]);

  const rows =
    ranking.length === 0 ? (
      <motion.div
        className={cn(
          'flex flex-col items-center justify-center text-center font-display',
          tv ? 'h-full gap-[2vmin] text-[5.5vmin] text-cream ink-outline-thin' : 'gap-2 py-6 text-2xl',
        )}
        animate={{ rotate: [-2, 2, -2] }}
        transition={{ duration: 0.5, repeat: Infinity }}
      >
        <span className={tv ? 'text-[16vmin]' : 'text-6xl'} aria-hidden>
          🥁
        </span>
        {t.stage.results.deliberating}
      </motion.div>
    ) : (
      <ol key={rankingKey} className={cn('flex flex-col', tv ? 'gap-[1.6vmin]' : 'gap-2')}>
        {ranking.map((row, i) => {
          const winner = row.rank === 1;
          const players = rosters.find((r) => r.team.id === row.team.id)?.players ?? [];
          return (
            <motion.li
              key={row.team.id}
              initial={{ opacity: 0, x: -80, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: winner ? 11 : 18, delay: (ranking.length - 1 - i) * step + 0.2 }}
              className={cn(
                'flex items-center rounded-full border-ink font-display leading-none',
                tv
                  ? 'gap-[1.6vmin] border-[0.5vmin] py-[1vmin] pe-[3vmin] ps-[1.6vmin] shadow-[0_0.9vmin_0_0_var(--color-ink)]'
                  : 'gap-2 border-[3px] py-1.5 pe-4 ps-2 shadow-hard-sm',
                tv ? (winner ? 'text-[6.2vmin]' : 'text-[4.8vmin]') : winner ? 'text-2xl' : 'text-xl',
              )}
              style={{ background: row.team.color, color: textOn(row.team.color) }}
            >
              <PlaceMark place={row.rank} />
              <span aria-hidden>{row.team.emoji}</span>
              <span className="min-w-0 flex-1 truncate">{row.team.name}</span>
              {tv && <AvatarStack players={players} color={row.team.color} size={winner ? '7vmin' : '5.6vmin'} max={4} />}
              {!tiebreak && (
                <span
                  className={cn(
                    'rounded-full border-ink bg-paper text-ink tabular-nums',
                    tv ? 'border-[0.4vmin] px-[2vmin] py-[0.6vmin]' : 'border-2 px-2.5 py-0.5',
                  )}
                >
                  +{row.points}
                </span>
              )}
            </motion.li>
          );
        })}
      </ol>
    );

  if (!tv) {
    return (
      <Panel className="flex flex-col gap-3">
        <div>
          <p className="font-display text-lg text-ink-soft">{title}</p>
          <h2 className="text-4xl text-pumpkin-deep">{t.stage.results.title}</h2>
        </div>
        {rows}
      </Panel>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col gap-[2.5vmin] px-[5vmin] pt-[3vmin] pb-[4vmin]">
      <Sunburst className="opacity-60" />
      <header className="relative shrink-0 text-center">
        <p className="font-display text-[4vmin] text-cream ink-outline-thin">{title}</p>
        <h1 className="text-[11vmin] text-gold ink-outline">{t.stage.results.title}</h1>
      </header>
      <div className="relative grid min-h-0 flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-[4vmin]">
        <div className="flex min-h-0 flex-col justify-center">{rows}</div>
        <div className="flex min-h-0 flex-col justify-center">
          <div className="rounded-[3.5vmin] border-[0.55vmin] border-ink bg-cream p-[3vmin] shadow-[0_1.1vmin_0_0_var(--color-ink)]">
            <h2 className="mb-[2vmin] text-[4vmin] text-pumpkin-deep">{t.stage.results.standings}</h2>
            <StandingsList standings={revealed ? show.standings : before} tv />
          </div>
        </div>
      </div>
    </div>
  );
}
