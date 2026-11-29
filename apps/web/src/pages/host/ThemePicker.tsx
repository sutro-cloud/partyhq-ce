import {
  CUSTOM_PROMPT_MAX,
  themeColors,
  withColorOverrides,
  type ThemeColorKey,
  type ThemeColorOverrides,
  type ThemeKind,
  type ThemePalette,
} from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Palette, RotateCcw, Sparkles, Trash2, TriangleAlert, WandSparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { entityQueries, useApi, useHealth } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { contrast, INK } from '../../lib/color.ts';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { useConfirm } from '../../ui/Confirm.tsx';
import { ErrorNote, Field, TextArea } from '../../ui/fields.tsx';
import { Chip, Panel } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { BUILT_IN_THEMES } from '../../ui/looks.ts';

const sky = (palette: ThemePalette) => `linear-gradient(180deg, ${palette.sky.join(', ')})`;

/** The theme's sky with its mascot on it: the top of a theme's card, and the colour editor's preview. */
function ThemeArt({ palette, logo, children }: { palette: ThemePalette | null; logo: string | null; children?: ReactNode }) {
  return (
    <span
      className="relative flex h-32 items-center justify-center"
      style={{ background: palette ? sky(palette) : 'repeating-linear-gradient(45deg, #f3e2c3 0 12px, #fff5e1 12px 24px)' }}
    >
      {logo ? (
        <img src={logo} alt="" className="h-28 w-28 object-contain drop-shadow-[0_3px_0_#2a1438]" />
      ) : (
        <WandSparkles className="size-12 text-ink-soft" strokeWidth={2.25} />
      )}
      {children}
    </span>
  );
}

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
      <ThemeArt palette={palette} logo={logo}>
        {active && (
          <span className="absolute end-2 top-2 flex size-8 items-center justify-center rounded-full border-[2.5px] border-ink bg-gold">
            <Check className="size-5" strokeWidth={3.5} />
          </span>
        )}
      </ThemeArt>
      <span className="flex items-center justify-between gap-2 border-t-[3px] border-ink px-3 py-2">
        <span className="min-w-0 truncate font-display text-xl">{name}</span>
        {palette && (
          <span className="flex shrink-0" aria-hidden>
            {[palette.primary, palette.highlight, palette.pop, palette.fresh].map((color) => (
              <span key={color} className="-ms-1 size-4 rounded-full border-2 border-ink" style={{ background: color }} />
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

/** Below this, ink text on a button is hard to read (WCAG's floor for large text). */
const READABLE = 3;

/** The colours ink text sits on: the primary, gold, and sky buttons, picked tiles, and chips. Text on the sky has its own outline. */
const INK_ON: ReadonlySet<ThemeColorKey> = new Set(['primary', 'highlight', 'panel']);

/**
 * Changes the colours of a drawn custom theme. The host's colours are kept apart from the ones read off the logo, so
 * resetting brings those back, and a new custom theme starts from its own. A colour that makes ink text hard to read
 * gets a warning, but it is the host's call.
 */
function ColorsSheet({
  open,
  onClose,
  palette,
  overrides,
  logo,
}: {
  open: boolean;
  onClose: () => void;
  palette: ThemePalette;
  overrides: ThemeColorOverrides;
  logo: string | null;
}) {
  const t = useT();
  const save = useApi('setCustomThemeColors');
  const reset = useApi('resetCustomThemeColors');
  const [confirmSheet, ask] = useConfirm();
  const [draft, setDraft] = useState<ThemeColorOverrides>({});
  const fields: { key: ThemeColorKey; label: string; hint?: string }[] = [
    { key: 'skyTop', label: t.settings.themeColorSkyTop },
    { key: 'skyBottom', label: t.settings.themeColorSkyBottom },
    { key: 'primary', label: t.settings.themeColorPrimary, hint: t.settings.themeColorPrimaryHint },
    { key: 'highlight', label: t.settings.themeColorHighlight, hint: t.settings.themeColorHighlightHint },
    { key: 'panel', label: t.settings.themeColorPanel, hint: t.settings.themeColorPanelHint },
    { key: 'pop', label: t.settings.themeColorPop, hint: t.settings.themeColorPopHint },
  ];
  const now = themeColors(palette);
  // Only what moved away from the colours on screen now: a colour put back is no change, and leaves the sky's blend alone.
  const changes: ThemeColorOverrides = Object.fromEntries(Object.entries(draft).filter(([key, color]) => color !== now[key as ThemeColorKey]));
  const preview = withColorOverrides(palette, changes);
  const shown = themeColors(preview);
  const close = () => {
    setDraft({});
    save.reset();
    reset.reset();
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title={t.settings.themeEditColors}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate({ body: { ...overrides, ...changes } }, { onSuccess: close });
        }}
      >
        <p className="text-ink-soft">{t.settings.themeColorsBlurb}</p>
        <div className="flex flex-col overflow-hidden rounded-2xl border-[3px] border-ink" aria-hidden>
          <ThemeArt palette={preview} logo={logo} />
          <span className="flex flex-wrap gap-2 border-t-[3px] border-ink bg-paper p-3">
            {fields
              .filter(({ key }) => key !== 'skyTop' && key !== 'skyBottom')
              .map(({ key, label }) => (
                <span key={key} className="rounded-full border-[2.5px] border-ink px-3 py-1 font-display text-ink" style={{ background: shown[key] }}>
                  {label}
                </span>
              ))}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.map(({ key, label, hint }) => (
            <Field
              key={key}
              label={label}
              hint={
                INK_ON.has(key) && contrast(INK, shown[key]) < READABLE ? (
                  <span className="flex items-start gap-1.5 font-semibold text-ink">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2.75} />
                    {t.settings.themeColorLowContrast}
                  </span>
                ) : undefined
              }
            >
              <span className="flex min-h-12 items-center gap-3">
                <input
                  type="color"
                  value={shown[key]}
                  onChange={(event) => setDraft((previous) => ({ ...previous, [key]: event.target.value }))}
                  className="h-12 w-20 shrink-0 cursor-pointer rounded-2xl border-[3px] border-ink bg-paper p-1"
                />
                <span className="min-w-0 flex-1 text-sm text-ink-soft">{hint}</span>
                {(key in overrides || key in changes) && <Chip className="shrink-0">{t.settings.themeColorChanged}</Chip>}
              </span>
            </Field>
          ))}
        </div>
        <ErrorNote error={save.error ?? reset.error} />
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" variant="go" disabled={save.isPending || Object.keys(changes).length === 0}>
            <Check className="size-5" strokeWidth={4} />
            {t.settings.themeColorsSave}
          </Button>
          <Button
            variant="plain"
            disabled={reset.isPending || Object.keys(overrides).length === 0}
            onClick={() =>
              ask({
                title: t.settings.themeColorsResetTitle,
                body: t.settings.themeColorsResetBody,
                confirm: t.settings.themeColorsReset,
                variant: 'danger',
                onConfirm: () => reset.mutate({}, { onSuccess: close }),
              })
            }
          >
            <RotateCcw className="size-5" strokeWidth={2.75} />
            {t.settings.themeColorsReset}
          </Button>
        </div>
        {confirmSheet}
      </form>
    </Sheet>
  );
}

/** Picks the look of every screen, describes a custom one for the AI to draw, and changes the colours it drew. */
export function ThemePicker() {
  const t = useT();
  const theme = useQuery(entityQueries.theme).data;
  const aiOn = useHealth().data?.ai.avatars === true;
  const pick = useApi('setTheme');
  const generate = useApi('generateTheme');
  const clear = useApi('clearCustomTheme');
  const [confirmSheet, ask] = useConfirm();
  const [prompt, setPrompt] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  if (!theme) return null;
  const { custom } = theme;
  const drawing = custom.status === 'generating' || generate.isPending;
  const draft = prompt ?? custom.prompt;
  const choose = (active: ThemeKind) => pick.mutate({ body: { active } });
  const builtIn = [
    { kind: 'party', name: t.settings.themeParty },
    { kind: 'thanksgiving', name: t.settings.themeThanksgiving },
    { kind: 'xmas', name: t.settings.themeChristmas },
  ] as const;

  return (
    <Panel className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl">{t.settings.themeTitle}</h2>
        <p className="text-ink-soft">{t.settings.themeBlurb}</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {builtIn.map(({ kind, name }) => (
          <ThemeCard
            key={kind}
            name={name}
            palette={BUILT_IN_THEMES[kind].palette}
            logo={BUILT_IN_THEMES[kind].logo}
            active={theme.active === kind}
            disabled={pick.isPending}
            onPick={() => choose(kind)}
          />
        ))}
        <div className="flex flex-col gap-2">
          <ThemeCard
            name={t.settings.themeCustom}
            palette={custom.palette}
            logo={custom.logoUrl}
            active={theme.active === 'custom'}
            disabled={pick.isPending || !custom.palette}
            onPick={() => choose('custom')}
          />
          {custom.palette && (
            <Button variant="plain" size="sm" disabled={drawing} onClick={() => setEditing(true)}>
              <Palette className="size-4" strokeWidth={2.75} />
              {t.settings.themeEditColors}
            </Button>
          )}
        </div>
      </div>
      {custom.palette && (
        <ColorsSheet open={editing} onClose={() => setEditing(false)} palette={custom.palette} overrides={custom.overrides} logo={custom.logoUrl} />
      )}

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
