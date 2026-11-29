import type { Game, Standing } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import type { Roster } from '../../api/queries.ts';
import { sounds } from '../../lib/audio.ts';
import { confettiLoop } from '../../lib/confetti.ts';
import { useT } from '../../i18n/index.ts';
import { MEDALS } from '../../lib/text.ts';
import { TeamBadge } from '../../ui/Avatar.tsx';
import { Sunburst } from '../../ui/Backdrop.tsx';
import { cn } from '../../ui/cn.ts';
import { Character } from '../Character.tsx';
import { moodForPlace } from '../moods.ts';
import { PhotoDrift } from '../PhotoDrift.tsx';
import { tieSplitText } from '../Standings.tsx';
import type { StateOf, ViewProps } from '../Stage.tsx';
import { SongPlayer } from '../SongPlayer.tsx';

/** Step height as a share of the tallest, and when it rises, by place. Third rises first so first lands last. */
const STEP_BY_PLACE: Record<number, { height: number; delay: number }> = {
  1: { height: 1, delay: 1.7 },
  2: { height: 0.79, delay: 0.9 },
  3: { height: 0.62, delay: 0.2 },
};
const MAX_STEPS = { tv: 5, phone: 3 };

/**
 * How big a team's characters stand on its step. They overlap by about a third, so `width` (the
 * step's width) fits n characters at width / (0.7n + 0.3); the cap keeps a small team from
 * towering. Teams wrap into rows of four, back rows peeking over the front.
 */
const CROWD = {
  tv: { width: 44, cap: { champion: 12.5, other: 11 }, perRow: 4, unit: 'vmin' },
  phone: { width: 6.6, cap: { champion: 2.6, other: 2.3 }, perRow: 4, unit: 'rem' },
} as const;

function Crowd({ standing, roster, tv, steps }: { standing: Standing; roster: Roster | undefined; tv: boolean; steps: number }) {
  const players = roster?.players ?? [];
  const crowd = CROWD[tv ? 'tv' : 'phone'];
  const width = tv && steps > 3 ? crowd.width * (3 / steps) : crowd.width;
  const perRow = Math.min(crowd.perRow, Math.max(1, players.length));
  const size = Math.min(standing.place === 1 ? crowd.cap.champion : crowd.cap.other, width / (0.7 * perRow + 0.3));
  const rows: (typeof players)[] = [];
  for (let i = 0; i < players.length; i += perRow) rows.push(players.slice(i, i + perRow));
  const mood = moodForPlace(standing.place, true);
  return (
    <div className="flex flex-col items-center">
      {rows.map((row, r) => (
        <div key={r} className="flex justify-center" style={{ marginTop: r === 0 ? 0 : `${-0.75 * size}${crowd.unit}` }}>
          {row.map((player, i) => (
            <div key={player.id} style={{ marginLeft: i === 0 ? 0 : `${-0.3 * size}${crowd.unit}`, zIndex: r * 10 + (i % 2) }} className="relative">
              <Character player={player} color={standing.team.color} mood={mood} size={size} unit={crowd.unit} delay={(r * perRow + i) * 0.17} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Every team in the top three places stands on the podium, so a tie never leaves someone off it.
 * The leader takes the middle and the rest alternate left and right, which keeps first place
 * centered even when two teams share second.
 */
function podiumOrder(standings: Standing[], max: number): Standing[] {
  const medalists = standings.filter((s) => s.place <= 3).slice(0, max);
  return medalists.reduce<Standing[]>((row, standing, i) => (i % 2 === 1 ? [standing, ...row] : [...row, standing]), []);
}

/** A lap of the ticker is at least a step wide, so the loop never shows a gap and a single win scrolls by on its own. */
const LAP_VMIN = 46;
const BADGE_VMIN = 6.8;
const SECONDS_PER_BADGE = 1.4;

/**
 * The badges of the games a team won, scrolling right to left along the bottom of its step. The
 * row is two identical laps that slide by one lap and start over, so the loop is seamless.
 */
function WinsTicker({ wins, delay }: { wins: Game[]; delay: number }) {
  const t = useT();
  const lapVmin = Math.max(LAP_VMIN, wins.length * BADGE_VMIN);
  const lap = (
    <div className="flex shrink-0 justify-around" style={{ width: `${lapVmin}vmin` }}>
      {wins.map((game) => (
        <span key={game.id} className="flex size-[5.4vmin] shrink-0 items-center justify-center rounded-full border-[0.4vmin] border-ink bg-gold text-[3vmin]">
          {game.emoji}
        </span>
      ))}
    </div>
  );
  return (
    <motion.div
      className="mt-auto w-full overflow-hidden border-t-[0.45vmin] border-ink bg-paper/90 py-[0.8vmin]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: delay + 0.8 }}
      aria-label={t.stage.podium.gamesWon(wins.map((game) => game.name).join(', '))}
    >
      <div className="flex w-max animate-marquee" style={{ animationDuration: `${(lapVmin / BADGE_VMIN) * SECONDS_PER_BADGE}s` }} aria-hidden>
        {lap}
        {lap}
      </div>
    </motion.div>
  );
}

/** `tickers` is set when any step shows won games: every step then puts its medal beside its points, to leave room at the bottom. */
function Step({
  standing,
  roster,
  wins,
  tickers,
  steps,
  tallest,
  tv,
}: {
  standing: Standing;
  roster: Roster | undefined;
  wins: Game[];
  tickers: boolean;
  steps: number;
  tallest: number;
  tv: boolean;
}) {
  const t = useT();
  const { team, place, points } = standing;
  const { height, delay } = STEP_BY_PLACE[place]!;
  const champion = place === 1;
  const unit = tv ? 'vmin' : 'rem';
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col items-center justify-end', tv ? 'max-w-[46vmin]' : 'max-w-40')}>
      <motion.div
        className={cn('flex flex-col items-center text-center', tv ? 'gap-[1.2vmin] pb-[1.6vmin]' : 'gap-1 pb-1.5')}
        initial={{ opacity: 0, y: -60, scale: 0.6 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 13, delay: delay + 0.45 }}
      >
        {champion && (
          <motion.span
            className={tv ? 'text-[9vmin] leading-none' : 'text-4xl leading-none'}
            animate={{ rotate: [-8, 8, -8], y: [0, -6, 0] }}
            transition={{ duration: 1.6, repeat: Infinity }}
            aria-hidden
          >
            👑
          </motion.span>
        )}
        <Crowd standing={standing} roster={roster} tv={tv} steps={steps} />
        <TeamBadge
          team={team}
          size={tv ? 'lg' : 'sm'}
          className={
            tv
              ? champion
                ? 'border-[0.5vmin] px-[2.6vmin] py-[1.1vmin] text-[4.6vmin]'
                : 'border-[0.45vmin] px-[2.2vmin] py-[0.9vmin] text-[3.4vmin]'
              : undefined
          }
        />
      </motion.div>
      <motion.div
        className={cn(
          'flex w-full origin-bottom flex-col items-center justify-start border-ink font-display leading-none',
          tv ? 'rounded-t-[3vmin] border-[0.6vmin] border-b-0 pt-[1.8vmin]' : 'rounded-t-2xl border-[3px] border-b-0 pt-2',
        )}
        style={{ height: `${tallest * height}${unit}`, background: team.color }}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ type: 'spring', stiffness: 170, damping: 16, delay }}
      >
        <div className={cn('flex items-center', tickers ? 'gap-[1.4vmin]' : 'flex-col')}>
          <span className={tickers ? 'text-[7vmin]' : tv ? 'text-[9vmin]' : 'text-4xl'}>{MEDALS[place - 1] ?? t.common.ordinal(place)}</span>
          <span
            className={cn(
              'rounded-full border-ink bg-paper text-ink tabular-nums',
              !tickers && 'mt-[0.4em]',
              tv ? 'border-[0.4vmin] px-[2vmin] py-[0.6vmin] text-[3.4vmin]' : 'border-2 px-2.5 py-0.5 text-base',
            )}
          >
            {t.common.points(points)}
          </span>
        </div>
        {standing.decidedBy && (
          <span className={cn('font-sans font-semibold', tv ? 'mt-[0.8vmin] text-[2.2vmin]' : 'mt-1 text-xs')}>
            ⚖️ {tieSplitText(t, standing.decidedBy).short}
          </span>
        )}
        {tickers && wins.length > 0 && <WinsTicker wins={wins} delay={delay} />}
      </motion.div>
    </div>
  );
}

export function PodiumView({ show, tv }: ViewProps<StateOf<'podium'>>) {
  const t = useT();
  const { standings, rosters, settings } = show;
  const steps = podiumOrder(standings, tv ? MAX_STEPS.tv : MAX_STEPS.phone);
  const rest = standings.filter((s) => !steps.includes(s));
  // Phones leave the won games to the leaderboard; the TV scrolls them along each step.
  const tickers = tv && steps.some((s) => (show.winsByTeam.get(s.team.id)?.length ?? 0) > 0);

  useEffect(() => {
    if (tv) sounds.fanfare();
    return confettiLoop();
  }, [tv]);

  return (
    <div
      className={cn(
        'flex flex-col items-center',
        tv
          ? 'absolute inset-0 gap-[1.6vmin] px-[5vmin] pt-[3vmin]'
          : 'relative gap-3 overflow-hidden rounded-[1.75rem] border-[3px] border-ink bg-sky px-3 pt-4 shadow-hard',
      )}
    >
      {tv && settings.podiumMusic && <SongPlayer song={settings.podiumMusic} state="playing" />}
      {tv && settings.podiumPhotos ? <PhotoDrift /> : <Sunburst className="opacity-70" />}
      <motion.h1
        className={cn('relative text-center text-gold ink-outline', tv ? 'text-[11vmin]' : 'text-4xl')}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 11 }}
      >
        🏆 {t.stage.podium.champions}
      </motion.h1>

      {settings.prizeText && (
        <motion.p
          className={cn(
            'relative max-w-full border-ink bg-gold text-center font-display',
            tv
              ? 'rounded-full border-[0.5vmin] px-[4vmin] py-[1.2vmin] text-[4vmin] shadow-[0_0.9vmin_0_0_var(--color-ink)]'
              : 'rounded-3xl border-[2.5px] px-4 py-1.5 text-lg leading-tight shadow-hard-sm',
          )}
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 2.4, type: 'spring', stiffness: 240, damping: 14 }}
        >
          🎁 {settings.prizeText}
        </motion.p>
      )}

      <div className={cn('relative flex w-full flex-1 items-end justify-center', tv ? 'min-h-0 gap-[2vmin]' : 'gap-2 pt-2')}>
        {steps.map((standing) => (
          <Step
            key={standing.team.id}
            standing={standing}
            roster={rosters.find((r) => r.team.id === standing.team.id)}
            wins={show.winsByTeam.get(standing.team.id) ?? []}
            tickers={tickers}
            steps={steps.length}
            tallest={tv ? (rest.length > 0 ? (tickers ? 28 : 24) : 31) : 11}
            tv={tv}
          />
        ))}
      </div>

      {/* Everyone off the podium is listed, so a team that ties its way past the steps never goes missing. */}
      {rest.length > 0 && (
        <motion.ul
          className={cn(
            'relative flex w-full shrink-0 flex-wrap items-center justify-center border-ink bg-cream',
            tv
              ? 'mb-[2.5vmin] gap-x-[2.5vmin] gap-y-[1vmin] rounded-[4vmin] border-[0.5vmin] px-[3vmin] py-[1.2vmin] shadow-[0_0.9vmin_0_0_var(--color-ink)]'
              : 'mb-3 gap-x-3 gap-y-1.5 rounded-3xl border-[2.5px] px-3 py-2 shadow-hard-sm',
          )}
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.8, type: 'spring', stiffness: 220, damping: 18 }}
        >
          {rest.map((s) => (
            <li key={s.team.id} className={cn('flex items-center font-display leading-none', tv ? 'gap-[1vmin] text-[2.8vmin]' : 'gap-1.5 text-sm')}>
              <span>{t.common.ordinal(s.place)}</span>
              <TeamBadge team={s.team} size={tv ? 'md' : 'sm'} className={tv ? 'border-[0.4vmin] px-[1.8vmin] py-[0.7vmin] text-[2.6vmin]' : undefined} />
              <span className="tabular-nums">{t.common.points(s.points)}</span>
            </li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}
