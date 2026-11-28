import type { SuperCelebrationOnAir } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { serverNow, useServerNow } from '../api/live.ts';
import { useSuperCelebrations, type Show } from '../api/queries.ts';
import { useT, type Catalog } from '../i18n/index.ts';
import { celebrationConfetti } from '../lib/confetti.ts';
import { setTakeover } from './takeover.ts';

/** A video that loads slowly may run a little past its booking; past this, it gives way anyway. */
const OVERRUN_MS = 4000;
/** A TV that tunes in this far into a booking joins the video where the others are. */
const LATE_JOIN_MS = 1500;

/** "Ann", or "Ann & Bob": who stars in a super celebration. */
export function castNames(cast: readonly string[], show: Show, t: Catalog): string {
  return t.stage.castList(cast.map((id) => show.players.find((p) => p.id === id)?.name ?? t.stage.someone));
}

/** One showing: the same video sent to the TV again is a new booking, and plays again. */
const showingOf = (booking: SuperCelebrationOnAir) => `${booking.id}@${booking.startsAt}`;

/**
 * Plays booked super celebrations over the whole TV, one after another, then gets out of the way.
 * The next booked video loads in the background so it starts on time.
 */
export function SuperCelebrationTakeover({ show }: { show: Show }) {
  const t = useT();
  const onAir = useSuperCelebrations().data?.onAir ?? [];
  const now = useServerNow(200);
  const [finished, setFinished] = useState<ReadonlySet<string>>(new Set());
  const current = onAir.find((b) => b.startsAt <= now && now < b.endsAt + OVERRUN_MS && !finished.has(showingOf(b))) ?? null;
  const showing = current && showingOf(current);
  const upcoming = onAir.find((b) => b.startsAt > now) ?? null;

  useEffect(() => {
    setTakeover(showing !== null);
    if (showing) celebrationConfetti();
  }, [showing]);
  useEffect(() => () => setTakeover(false), []);

  return (
    <>
      {upcoming && <video key={`next-${upcoming.id}`} src={upcoming.videoUrl} preload="auto" muted className="hidden" aria-hidden />}
      <AnimatePresence>
        {current && (
          <motion.div
            key={showing}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink"
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            <video
              src={current.videoUrl}
              autoPlay
              playsInline
              className="size-full object-contain"
              onLoadedMetadata={(event) => {
                const late = serverNow() - current.startsAt;
                if (late > LATE_JOIN_MS) event.currentTarget.currentTime = late / 1000;
              }}
              onEnded={() => setFinished((done) => new Set(done).add(showingOf(current)))}
              onError={() => setFinished((done) => new Set(done).add(showingOf(current)))}
            />
            <motion.p
              className="absolute bottom-[4vmin] max-w-[90vw] truncate rounded-full border-[0.5vmin] border-ink bg-gold px-[4vmin] py-[1.4vmin] font-display text-[4.5vmin] leading-none shadow-[0_0.8vmin_0_0_var(--color-ink)]"
              initial={{ y: '200%' }}
              animate={{ y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.3 }}
            >
              🎉 {t.stage.takeover.superCelebration(castNames(current.cast, show, t))}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
