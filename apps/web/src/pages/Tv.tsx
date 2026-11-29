import { motion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../api/queries.ts';
import { logout } from '../api/session.ts';
import { unlockAudio } from '../lib/audio.ts';
import { useT } from '../i18n/index.ts';
import { useIdle } from '../lib/hooks.ts';
import { JoinCard, joinAddress } from '../stage/JoinCard.tsx';
import { Stage } from '../stage/Stage.tsx';
import { Sunburst } from '../ui/Backdrop.tsx';
import { Button } from '../ui/Button.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';

const CURSOR_IDLE_MS = 3000;

/**
 * The big screen. Browsers block sound until this page itself is clicked, hence the one-time splash,
 * which already shows how to join, so guests can get online while the host sets up.
 */
export function TvPage() {
  const t = useT();
  const [started, setStarted] = useState(false);
  const idle = useIdle(CURSOR_IDLE_MS);
  const settings = useSettings().data;

  if (!started) {
    return (
      <div
        className="fixed inset-0 flex cursor-pointer flex-col items-center justify-center gap-[3.5vmin] overflow-hidden px-[4vw] py-[5vmin]"
        onClick={() => {
          unlockAudio();
          // Only a click on this page may enter browser fullscreen; the remote's fullscreen button then just fills it.
          document.documentElement.requestFullscreen?.().catch(() => {});
          setStarted(true);
        }}
      >
        <Sunburst className="opacity-70" />
        <Wordmark className="relative text-[min(12vmin,6.5vw)] portrait:text-[8vw]" />
        <motion.div className="relative" animate={{ scale: [1, 1.07, 1] }} transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}>
          <Button size="xl" autoFocus>
            {t.shell.tv.start}
          </Button>
        </motion.div>
        <span className="relative rounded-full bg-ink/80 px-[1.2em] py-[0.4em] text-[min(2.4vmin,1.6vw)] font-semibold text-cream portrait:text-[2.4vw]">
          {t.shell.tv.startHint}
        </span>
        {settings && (
          <JoinCard address={joinAddress()} settings={settings} stackInPortrait className="relative text-[min(2.5vmin,1.4vw)] portrait:text-[2.9vw]" />
        )}
        <Button
          variant="plain"
          size="sm"
          className="absolute top-[3vmin] end-[3vmin]"
          onClick={(event) => {
            // The whole splash starts the show; this corner button must not.
            event.stopPropagation();
            void logout();
          }}
        >
          <LogOut className="size-4" strokeWidth={3} />
          {t.shell.tv.logOut}
        </Button>
      </div>
    );
  }

  return (
    <div className={idle ? 'cursor-none' : undefined}>
      <Stage tv />
    </div>
  );
}
