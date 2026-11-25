import { motion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../api/queries.ts';
import { logout } from '../api/session.ts';
import { unlockAudio } from '../lib/audio.ts';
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
  const [started, setStarted] = useState(false);
  const idle = useIdle(CURSOR_IDLE_MS);
  const settings = useSettings().data;

  if (!started) {
    return (
      <div
        className="fixed inset-0 flex cursor-pointer flex-col items-center justify-center gap-[5vmin] overflow-hidden"
        onClick={() => {
          unlockAudio();
          // Only a click on this page may enter browser fullscreen; the remote's fullscreen button then just fills it.
          document.documentElement.requestFullscreen?.().catch(() => {});
          setStarted(true);
        }}
      >
        <Sunburst className="opacity-70" />
        <Wordmark className="relative text-[17vmin]" />
        <motion.div className="relative" animate={{ scale: [1, 1.07, 1] }} transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}>
          <Button size="xl" autoFocus>
            Tap to start the show
          </Button>
        </motion.div>
        <span className="relative rounded-full bg-ink/80 px-[3vmin] py-[1vmin] text-[2.6vmin] font-semibold text-cream">One tap turns the sound on and fills the screen</span>
        {settings && <JoinCard address={joinAddress()} wifiName={settings.wifiName} wifiPassword={settings.wifiPassword} className="relative text-[3.2vmin]" />}
        <Button
          variant="plain"
          size="sm"
          className="absolute right-[3vmin] bottom-[3vmin]"
          onClick={(event) => {
            // The whole splash starts the show; this corner button must not.
            event.stopPropagation();
            void logout();
          }}
        >
          <LogOut className="size-4" strokeWidth={3} />
          Log out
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
