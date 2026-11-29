import { Smile } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { cn } from './cn.ts';
import { Sheet } from './Sheet.tsx';

/** The full picker loads only when someone opens it, so players' phones never download it. */
const EmojiPickerPanel = lazy(() => import('./EmojiPickerPanel.tsx'));

/**
 * Picks one emoji: a few quick ideas inline, and the whole searchable set in a sheet. The current
 * pick shows first even when it isn't one of the ideas.
 */
export function EmojiField({
  label,
  hint,
  value,
  ideas,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  ideas: readonly string[];
  onChange: (emoji: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const shown = ideas.includes(value) ? ideas : [value, ...ideas.slice(0, -1)];
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 ps-1 font-display text-lg leading-none">{label}</legend>
      <div className="grid grid-cols-6 gap-2">
        {shown.map((idea) => (
          <button
            key={idea}
            type="button"
            aria-pressed={idea === value}
            aria-label={t.ui.emoji.use(idea)}
            onClick={() => onChange(idea)}
            className={cn(
              'flex aspect-square min-h-12 items-center justify-center rounded-2xl border-[3px] text-2xl',
              idea === value ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/25 bg-paper',
            )}
          >
            {idea}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 flex min-h-12 items-center justify-center gap-2 rounded-full border-[3px] border-ink bg-paper font-display text-lg shadow-hard-sm"
      >
        <Smile className="size-5" strokeWidth={2.75} />
        {t.ui.emoji.more}
      </button>
      {hint && <p className="ps-1 text-sm text-ink-soft">{hint}</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title={t.ui.emoji.pick(label)}>
        <Suspense fallback={<p className="py-16 text-center font-display text-lg text-ink-soft">{t.ui.emoji.loading}</p>}>
          <EmojiPickerPanel
            value={value}
            onPick={(emoji) => {
              onChange(emoji);
              setOpen(false);
            }}
          />
        </Suspense>
      </Sheet>
    </fieldset>
  );
}
