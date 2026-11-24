import type { LaunchTarget, RoomSummary } from '@playgiving/shared';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@web/ui/Button.tsx';
import { Chip } from '@web/ui/Panel.tsx';
import { Check, Copy, Gamepad2, Tv } from 'lucide-react';
import { useState } from 'react';
import { openRoom } from '../api.ts';

/** `https://play.example.com` → `play.example.com`, the way people say it out loud. */
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, '');

export function RoomCounts({ room }: { room: RoomSummary }) {
  const { players, teams, games, gamesPlayed } = room.counts;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return (
    <div className="flex flex-wrap gap-1.5">
      <Chip>👥 {plural(players, 'player')}</Chip>
      <Chip>🎽 {plural(teams, 'team')}</Chip>
      <Chip>
        🎲 {plural(games, 'game')}
        {gamesPlayed > 0 && <span className="text-ink-soft">· {gamesPlayed} played</span>}
      </Chip>
    </div>
  );
}

/** The two ways into a room from here, each signed in as its host in a new tab. */
export function OpenButtons({ room, size = 'md' }: { room: RoomSummary; size?: 'sm' | 'md' | 'lg' }) {
  const open = useMutation({ mutationFn: (to: LaunchTarget) => openRoom(room.id, to) });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="sky" size={size} disabled={!room.host || open.isPending} onClick={() => open.mutate('tv')}>
          <Tv className="size-[1.1em]" /> Open the TV
        </Button>
        <Button variant="primary" size={size} disabled={!room.host || open.isPending} onClick={() => open.mutate('remote')}>
          <Gamepad2 className="size-[1.1em]" /> Host remote
        </Button>
      </div>
      {open.error && <p className="font-semibold text-cranberry">{open.error.message}</p>}
    </div>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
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
      {copied ? 'Copied!' : label}
    </Button>
  );
}
