import { cn } from './cn.ts';
import { PARTY_HQ } from './looks.ts';

/**
 * Party HQ's mark and name, on the screens that belong to the app rather than a room: the admin portal, and the login
 * and TV screens before anyone is in a room. It never moves, the name is white, and it stays on one line. A room's
 * title is WordmarkLook's job. Font size comes from the caller's className.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div dir="ltr" className={cn('flex items-center justify-center gap-[0.3em] whitespace-nowrap font-display leading-none', className)}>
      <img src={PARTY_HQ.logo} alt="" draggable={false} className="h-[1.3em] w-auto select-none" />
      <span className="text-white ink-outline">{PARTY_HQ.title}</span>
    </div>
  );
}
