import { BrandMark } from './BrandMark.tsx';
import { cn } from './cn.ts';
import { PARTY_HQ } from './looks.ts';
import { useThemeLook } from './theme.ts';
import { WordmarkLook } from './WordmarkLook.tsx';

/** The theme's mascot: the PartyHQ mark, the turkey, the mean Santa, or the custom theme's logo. */
export function Mascot({ className }: { className?: string }) {
  return <img src={useThemeLook().logo} alt="" draggable={false} className={cn('object-contain select-none', className)} />;
}

/**
 * Shows the event title from Settings, or PartyHQ's own still mark before anyone is in a room (the login screen, the TV
 * before it signs in). A room wearing the Party theme shares PartyHQ's colours and mark but is a party: its title wobbles.
 */
export function Wordmark({ mascot = true, className }: { mascot?: boolean; className?: string }) {
  const look = useThemeLook();
  if (look === PARTY_HQ) return <BrandMark className={className} />;
  return <WordmarkLook look={look} mascot={mascot} className={className} />;
}
