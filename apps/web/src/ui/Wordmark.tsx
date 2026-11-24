import { cn } from './cn.ts';
import { useThemeLook } from './theme.ts';
import { WordmarkLook } from './WordmarkLook.tsx';

/** The theme's mascot: the turkey, the mean Santa, or the custom theme's logo. */
export function Mascot({ className }: { className?: string }) {
  return <img src={useThemeLook().logo} alt="" draggable={false} className={cn('object-contain select-none', className)} />;
}

/** Shows the event title from Settings, on every screen including the login screen and the TV before it signs in. */
export function Wordmark({ mascot = true, className }: { mascot?: boolean; className?: string }) {
  return <WordmarkLook look={useThemeLook()} mascot={mascot} className={className} />;
}
