import { Backdrop } from '../../ui/Backdrop.tsx';
import { PARTY_HQ, useApplyTheme, type ThemeLook } from '../../ui/looks.ts';
import { WordmarkLook } from '../../ui/WordmarkLook.tsx';
import { useEffect, type ReactNode } from 'react';
import { rememberPickedLanguage, setLanguage, useI18n, useT } from '../../i18n/index.ts';
import { LanguagePicker } from '../../ui/LanguagePicker.tsx';

/** The admin portal always wears Party HQ's own look; each room's theme belongs to that room, never to the portal. */
export const LOOK: ThemeLook = PARTY_HQ;

export function Brand({ children }: { children: ReactNode }) {
  const t = useT();
  useApplyTheme(LOOK);
  // After the look's own title, which is the bare app name.
  useEffect(() => {
    document.title = t.portal.common.pageTitle;
  }, [t]);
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
      <img src={LOOK.logo} alt="" className="size-20 animate-float object-contain" />
      <p className="font-display text-2xl text-cream ink-outline">{label ?? t.portal.common.warmingUp}</p>
    </div>
  );
}

/** The portal's language, kept on this device like the login page's. */
export function PortalLanguagePicker({ className }: { className?: string }) {
  const { language } = useI18n();
  return (
    <LanguagePicker
      value={language}
      labeled={false}
      className={className ?? 'w-44'}
      onChange={(picked) => {
        if (!picked) return;
        rememberPickedLanguage(picked);
        void setLanguage(picked);
      }}
    />
  );
}
