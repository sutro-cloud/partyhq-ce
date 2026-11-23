import type { ReactNode } from 'react';
import { Mascot } from './Wordmark.tsx';

export function Loading({ label = 'Warming up the oven…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-3 p-8 text-center">
      <Mascot className="size-24 animate-float" />
      <p className="ink-outline font-display text-2xl text-cream">{label}</p>
    </div>
  );
}

export function Empty({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[1.75rem] border-[3px] border-dashed border-ink/50 bg-cream/70 px-6 py-8 text-center">
      <span className="text-5xl" aria-hidden>
        {emoji}
      </span>
      <h3 className="text-2xl">{title}</h3>
      {children && <div className="text-ink-soft">{children}</div>}
    </div>
  );
}
