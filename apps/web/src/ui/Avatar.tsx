import type { Player, Team } from '@playgiving/shared';
import { Crown } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useT } from '../i18n/index.ts';
import { lighten, textOn } from '../lib/color.ts';
import { initials } from '../lib/text.ts';
import { cn } from './cn.ts';

/** A host's face wears a small crown, wherever it shows. */
type AvatarPlayer = Pick<Player, 'name' | 'avatarUrl' | 'photoUrl'> & Partial<Pick<Player, 'role'>>;

const NEUTRAL_RING = '#f3e2c3';

/** `size` is any CSS length so the same face works in rem on phones and vmin on the TV. */
export function Avatar({
  player,
  color,
  size = '3rem',
  className,
}: {
  player: AvatarPlayer;
  color?: string | null;
  size?: string;
  className?: string;
}) {
  const t = useT();
  const ring = color ?? NEUTRAL_RING;
  const image = player.avatarUrl ?? player.photoUrl;
  return (
    <span
      className={cn('relative inline-block shrink-0 rounded-full border-ink', className)}
      style={
        {
          '--s': size,
          width: 'var(--s)',
          height: 'var(--s)',
          background: ring,
          padding: 'calc(var(--s) * 0.07)',
          borderWidth: 'max(2px, calc(var(--s) * 0.04))',
        } as CSSProperties
      }
    >
      <span
        className="flex size-full items-center justify-center overflow-hidden rounded-full border-ink font-display text-ink"
        style={{
          background: lighten(ring, 0.6),
          fontSize: 'calc(var(--s) * 0.34)',
          borderWidth: 'max(1.5px, calc(var(--s) * 0.025))',
        }}
      >
        {image ? <img src={image} alt="" className="size-full object-cover" draggable={false} /> : initials(player.name)}
      </span>
      {player.role === 'admin' && (
        // Tipped onto the top corner like a hat; sized from the avatar, so it reads the same on a phone and the TV.
        <span
          role="img"
          aria-label={t.common.host}
          className="absolute flex items-center justify-center rounded-full border-ink bg-gold text-ink"
          style={{
            width: 'max(1rem, calc(var(--s) * 0.36))',
            height: 'max(1rem, calc(var(--s) * 0.36))',
            top: 'calc(var(--s) * -0.08)',
            insetInlineStart: 'calc(var(--s) * -0.08)',
            borderWidth: 'max(1.5px, calc(var(--s) * 0.03))',
            transform: 'rotate(-18deg)',
          }}
        >
          <Crown className="size-[62%]" strokeWidth={2.75} aria-hidden />
        </span>
      )}
    </span>
  );
}

export function AvatarStack({
  players,
  color,
  size = '2.5rem',
  max = 6,
}: {
  players: AvatarPlayer[];
  color?: string;
  size?: string;
  max?: number;
}) {
  const shown = players.slice(0, max);
  const extra = players.length - shown.length;
  return (
    <span className="inline-flex items-center" style={{ '--s': size } as CSSProperties}>
      {shown.map((player, i) => (
        <Avatar
          key={i}
          player={player}
          color={color}
          size={size}
          className={i > 0 ? '-ms-[calc(var(--s)*0.28)]' : undefined}
        />
      ))}
      {extra > 0 && (
        <span className="ms-1 font-display text-ink" style={{ fontSize: 'calc(var(--s) * 0.42)' }}>
          +{extra}
        </span>
      )}
    </span>
  );
}

export function TeamBadge({
  team,
  className,
  size = 'md',
}: {
  team: Pick<Team, 'name' | 'color' | 'emoji'>;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center rounded-full border-ink font-display leading-none',
        size === 'sm' && 'gap-1 border-2 px-2.5 py-1 text-sm',
        size === 'md' && 'gap-1.5 border-[2.5px] px-3.5 py-1.5 text-lg',
        size === 'lg' && 'gap-2 border-[3px] px-5 py-2 text-2xl',
        className,
      )}
      style={{ background: team.color, color: textOn(team.color) }}
    >
      <span aria-hidden>{team.emoji}</span>
      <span className="truncate">{team.name}</span>
    </span>
  );
}
