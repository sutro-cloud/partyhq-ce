import { CUSTOM_PROMPT_MAX, type ThemeKind, type ThemePalette } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Sparkles, Trash2, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { entityQueries, useApi, useHealth } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { useConfirm } from '../../ui/Confirm.tsx';
import { ErrorNote, Field, TextArea } from '../../ui/fields.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { BUILT_IN_THEMES } from '../../ui/looks.ts';

const sky = (palette: ThemePalette) => `linear-gradient(180deg, ${palette.sky.join(', ')})`;

function ThemeCard({
  name,
  palette,
  logo,
  active,
  disabled,
  onPick,
}: {
  name: string;
  palette: ThemePalette | null;
  logo: string | null;
  active: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'flex flex-col overflow-hidden rounded-3xl border-[3px] border-ink bg-paper text-start shadow-hard-sm transition active:translate-y-[2px] active:shadow-none disabled:opacity-60',
        active && 'ring-4 ring-gold',
      )}
    >
      <span
        className="relative flex h-32 items-center justify-center"
        style={{ background: palette ? sky(palette) : 'repeating-linear-gradient(45deg, #f3e2c3 0 12px, #fff5e1 12px 24px)' }}
      >
        {logo ? (
          <img src={logo} alt="" className="h-28 w-28 object-contain drop-shadow-[0_3px_0_#2a1438]" />
        ) : (
          <WandSparkles className="size-12 text-ink-soft" strokeWidth={2.25} />
        )}
        {active && (
          <span className="absolute end-2 top-2 flex size-8 items-center justify-center rounded-full border-[2.5px] border-ink bg-gold">
            <Check className="size-5" strokeWidth={3.5} />
          </span>
        )}
      </span>
      <span className="flex items-center justify-between gap-2 border-t-[3px] border-ink px-3 py-2">
        <span className="font-display text-xl">{name}</span>
        {palette && (
          <span className="flex" aria-hidden>
            {[palette.primary, palette.highlight, palette.pop, palette.fresh].map((color) => (
              <span key={color} className="-ms-1 size-4 rounded-full border-2 border-ink" style={{ background: color }} />
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

/** Picks the look of every screen, and describes a custom one for the AI to draw. */
export function ThemePicker() {
  const t = useT();
  const theme = useQuery(entityQueries.theme).data;
  const aiOn = useHealth().data?.ai.avatars === true;
  const pick = useApi('setTheme');
  const generate = useApi('generateTheme');
  const clear = useApi('clearCustomTheme');
  const [confirmSheet, ask] = useConfirm();
  const [prompt, setPrompt] = useState<string | null>(null);
  if (!theme) return null;
  const { custom } = theme;
  const drawing = custom.status === 'generating' || generate.isPending;
  const draft = prompt ?? custom.prompt;
  const choose = (active: ThemeKind) => pick.mutate({ body: { active } });

  return (
    <Panel className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl">{t.settings.themeTitle}</h2>
        <p className="text-ink-soft">{t.settings.themeBlurb}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ThemeCard
          name={t.settings.themeThanksgiving}
          palette={BUILT_IN_THEMES.thanksgiving.palette}
          logo={BUILT_IN_THEMES.thanksgiving.logo}
          active={theme.active === 'thanksgiving'}
          disabled={pick.isPending}
          onPick={() => choose('thanksgiving')}
        />
        <ThemeCard
          name={t.settings.themeChristmas}
          palette={BUILT_IN_THEMES.xmas.palette}
          logo={BUILT_IN_THEMES.xmas.logo}
          active={theme.active === 'xmas'}
          disabled={pick.isPending}
          onPick={() => choose('xmas')}
        />
        <ThemeCard
          name={t.settings.themeCustom}
          palette={custom.palette}
          logo={custom.logoUrl}
          active={theme.active === 'custom'}
          disabled={pick.isPending || !custom.palette}
          onPick={() => choose('custom')}
        />
      </div>

      <form
        className="flex flex-col gap-3 rounded-2xl border-[3px] border-dashed border-ink/40 bg-paper p-3"
        onSubmit={(event) => {
          event.preventDefault();
          generate.mutate({ body: { prompt: draft.trim() } }, { onSuccess: () => setPrompt(null) });
        }}
      >
        <Field label={t.settings.themeDescribe} hint={t.settings.themeDescribeHint}>
          <TextArea
            value={draft}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={CUSTOM_PROMPT_MAX}
            rows={2}
            className="min-h-20"
            placeholder={t.settings.themePlaceholder}
            disabled={!aiOn}
          />
        </Field>
        {!aiOn && <p className="text-sm font-semibold text-ink-soft">{t.settings.themeNeedsAi}</p>}
        {custom.status === 'failed' && <ErrorNote error={new Error(t.settings.themeFailed(custom.error ?? ''))} />}
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" variant="grape" disabled={!aiOn || drawing || draft.trim().length < 3}>
            <Sparkles className={cn('size-5', drawing && 'animate-pulse-hot')} strokeWidth={2.75} />
            {drawing ? t.settings.themeDrawing : custom.palette ? t.settings.themeRegenerate : t.settings.themeGenerate}
          </Button>
          {/* Anything to clear: a drawn theme, or a description or failure left behind. */}
          {(custom.palette || custom.prompt || custom.status === 'failed') && (
            <Button
              variant="plain"
              disabled={drawing || clear.isPending}
              onClick={() =>
                ask({
                  title: t.settings.themeClearTitle,
                  body: theme.active === 'custom' ? t.settings.themeClearBodyActive : t.settings.themeClearBody,
                  confirm: t.settings.themeClear,
                  variant: 'danger',
                  onConfirm: () => clear.mutate({}, { onSuccess: () => setPrompt(null) }),
                })
              }
            >
              <Trash2 className="size-5" strokeWidth={2.75} />
              {t.settings.themeClear}
            </Button>
          )}
        </div>
        <ErrorNote error={generate.error ?? pick.error ?? clear.error} />
        {confirmSheet}
      </form>
    </Panel>
  );
}
