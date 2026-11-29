import type { LaunchTarget, RoomSummary } from '@playgiving/shared';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Panel.tsx';
import { Check, Copy, Gamepad2, Tv } from 'lucide-react';
import { useState } from 'react';
import { openRoom } from './api.ts';
import { useT } from '../../i18n/index.ts';

/** `https://play.example.com` → `play.example.com`, the way people say it out loud. */
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, '');

export function RoomCounts({ room }: { room: RoomSummary }) {
  const t = useT();
  const { players, teams, games, gamesPlayed } = room.counts;
  return (
    <div className="flex flex-wrap gap-1.5">
      <Chip>👥 {t.portal.common.players(players)}</Chip>
      <Chip>🎽 {t.portal.common.teams(teams)}</Chip>
      <Chip>
        🎲 {t.portal.common.games(games)}
        {gamesPlayed > 0 && <span className="text-ink-soft">· {t.portal.rooms.gamesPlayed(gamesPlayed)}</span>}
      </Chip>
    </div>
  );
}

/** The two ways into a room from here, each signed in as its host in a new tab. */
export function OpenButtons({ room, size = 'md' }: { room: RoomSummary; size?: 'sm' | 'md' | 'lg' }) {
  const t = useT();
  const open = useMutation({ mutationFn: (to: LaunchTarget) => openRoom(room.id, to) });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="sky" size={size} disabled={!room.host || open.isPending} onClick={() => open.mutate('tv')}>
          <Tv className="size-[1.1em]" /> {t.portal.rooms.openTv}
        </Button>
        <Button variant="primary" size={size} disabled={!room.host || open.isPending} onClick={() => open.mutate('remote')}>
          <Gamepad2 className="size-[1.1em]" /> {t.portal.rooms.openGameRoom}
        </Button>
      </div>
      {open.error && <p className="font-semibold text-cranberry">{open.error.message}</p>}
    </div>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="plain"
      size="sm"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        })
      }
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? t.portal.room.copied : label}
    </Button>
  );
}
