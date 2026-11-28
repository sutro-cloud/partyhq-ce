import { Backdrop } from '@web/ui/Backdrop.tsx';
import { THANKSGIVING, useApplyTheme, type ThemeLook } from '@web/ui/looks.ts';
import { WordmarkLook } from '@web/ui/WordmarkLook.tsx';
import type { ReactNode } from 'react';
import { useT } from './i18n/index.ts';

/** The admin site always wears the game's own Thanksgiving look; each room's theme belongs to that room. */
export const LOOK: ThemeLook = { ...THANKSGIVING, title: 'The Hunger Games' }; // i18n-ignore

export function Brand({ children }: { children: ReactNode }) {
  useApplyTheme(LOOK);
  return (
    <>
      <Backdrop look={LOOK} />
      {children}
    </>
  );
}

export function Title({ className }: { className?: string }) {
  return <WordmarkLook look={LOOK} className={className} />;
}

export function Loading({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3" role="status">
      <img src={LOOK.logo} alt="" className="size-20 animate-float" />
      <p className="font-display text-2xl text-cream ink-outline">{label ?? t.common.warmingUp}</p>
    </div>
  );
}
