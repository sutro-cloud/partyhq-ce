import { DEFAULT_LANGUAGE, LANGUAGE_INFO, LANGUAGES, type Language } from '@playgiving/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Globe, KeyRound, Settings } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { meQuery, useApi, useMe, useSettings } from '../api/queries.ts';
import { useT } from '../i18n/index.ts';
import { cn } from '../ui/cn.ts';
import { ErrorNote } from '../ui/fields.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { ChangePinForm } from './ChangePin.tsx';

/** A hint beside each language's own name. A flag stands for a country, so it never names the language alone. */
const FLAG: Record<Language, string> = { en: '🇺🇸', es: '🇪🇸', de: '🇩🇪', fr: '🇫🇷', pt: '🇧🇷', ja: '🇯🇵', zh: '🇨🇳', hi: '🇮🇳', ar: '🇸🇦', ru: '🇷🇺' }; // i18n-ignore: flags, not words

function Choice({ on, onClick, disabled, lead, children }: { on: boolean; onClick: () => void; disabled: boolean; lead: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex min-h-12 w-full items-center gap-3 rounded-2xl border-[2.5px] px-3 text-start font-display text-lg',
        on ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/20 bg-paper',
      )}
    >
      <span className="flex w-8 shrink-0 justify-center text-xl" aria-hidden>
        {lead}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      {on && <Check className="size-5 shrink-0" strokeWidth={3.5} />}
    </button>
  );
}

/** The player's own language: the room's, or one they pick, saved on the player so it follows them to any phone. */
function LanguageChoices() {
  const t = useT();
  const me = useMe().data;
  const room = useSettings().data?.language ?? DEFAULT_LANGUAGE;
  const queryClient = useQueryClient();
  const set = useApi('setMyLanguage');
  const pick = (language: Language | null) =>
    set.mutate({ body: { language } }, { onSuccess: ({ player }) => queryClient.setQueryData(meQuery.queryKey, player) });
  // While it saves, the list shows the new pick already.
  const current = set.isPending ? set.variables.body.language : (me?.language ?? null);
  return (
    <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={t.common.language.label}>
      <Choice on={current === null} disabled={set.isPending} onClick={() => pick(null)} lead={<Globe className="size-5" strokeWidth={2.75} />}>
        {t.common.language.followRoom(LANGUAGE_INFO[room].name)}
      </Choice>
      {LANGUAGES.map((language) => (
        <Choice key={language} on={current === language} disabled={set.isPending} onClick={() => pick(language)} lead={FLAG[language]}>
          <span lang={LANGUAGE_INFO[language].locale}>{LANGUAGE_INFO[language].name}</span>
        </Choice>
      ))}
      <ErrorNote error={set.error} />
    </div>
  );
}

/**
 * A gear beside the player's name on Home, for their own settings: their PIN and their language. One quiet button,
 * so Home's top stays short; the sheet has room for more settings later.
 */
export function MySettingsButton({ className }: { className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'menu' | 'pin'>('menu');
  const [pinChanged, setPinChanged] = useState(false);
  const show = () => (setView('menu'), setPinChanged(false), setOpen(true));
  return (
    <>
      <button
        type="button"
        aria-label={t.home.mySettings}
        onClick={show}
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full border-[2.5px] border-ink bg-cream shadow-hard-sm active:translate-y-[2px] active:shadow-none',
          className,
        )}
      >
        <Settings className="size-5" strokeWidth={2.75} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={view === 'pin' ? t.pin.change : t.home.mySettings}>
        {view === 'pin' ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setView('menu')}
              className="inline-flex min-h-11 items-center gap-1 self-start font-display text-lg text-ink-soft"
            >
              <ChevronLeft className="size-5 rtl:-scale-x-100" strokeWidth={3} />
              {t.common.back}
            </button>
            <ChangePinForm onDone={() => (setPinChanged(true), setView('menu'))} />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => setView('pin')}
              className="flex min-h-14 items-center gap-3 rounded-2xl border-[3px] border-ink bg-paper px-4 text-start font-display text-xl shadow-hard-sm active:translate-y-[2px] active:shadow-none"
            >
              <KeyRound className="size-6 shrink-0" strokeWidth={2.75} />
              <span className="flex-1">{t.pin.change}</span>
              {pinChanged && <span className="font-sans text-sm font-semibold text-ink-soft">{t.pin.changed}</span>}
              <ChevronRight className="size-5 shrink-0 rtl:-scale-x-100" strokeWidth={3} />
            </button>
            <section className="flex flex-col gap-2">
              <h3 className="ps-1 text-lg">{t.common.language.label}</h3>
              <LanguageChoices />
            </section>
          </div>
        )}
      </Sheet>
    </>
  );
}
