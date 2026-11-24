import { CUSTOM_PROMPT_MAX, type ThemeKind, type ThemePalette } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Sparkles, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { entityQueries, useApi, useHealth } from '../../api/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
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
        'flex flex-col overflow-hidden rounded-3xl border-[3px] border-ink bg-paper text-left shadow-hard-sm transition active:translate-y-[2px] active:shadow-none disabled:opacity-60',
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
          <span className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full border-[2.5px] border-ink bg-gold">
            <Check className="size-5" strokeWidth={3.5} />
          </span>
        )}
      </span>
      <span className="flex items-center justify-between gap-2 border-t-[3px] border-ink px-3 py-2">
        <span className="font-display text-xl">{name}</span>
        {palette && (
          <span className="flex" aria-hidden>
            {[palette.primary, palette.highlight, palette.pop, palette.fresh].map((color) => (
              <span key={color} className="-ml-1 size-4 rounded-full border-2 border-ink" style={{ background: color }} />
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

/** Picks the look of every screen, and describes a custom one for the AI to draw. */
export function ThemePicker() {
  const theme = useQuery(entityQueries.theme).data;
  const aiOn = Boolean(useHealth().data?.aiAvatars);
  const pick = useApi('setTheme');
  const generate = useApi('generateTheme');
  const [prompt, setPrompt] = useState<string | null>(null);
  if (!theme) return null;
  const { custom } = theme;
  const drawing = custom.status === 'generating' || generate.isPending;
  const draft = prompt ?? custom.prompt;
  const choose = (active: ThemeKind) => pick.mutate({ body: { active } });

  return (
    <Panel className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl">Theme</h2>
        <p className="text-ink-soft">Changes the background, colours, and mascot on every screen, right away.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ThemeCard
          name="Thanksgiving"
          palette={BUILT_IN_THEMES.thanksgiving.palette}
          logo={BUILT_IN_THEMES.thanksgiving.logo}
          active={theme.active === 'thanksgiving'}
          disabled={pick.isPending}
          onPick={() => choose('thanksgiving')}
        />
        <ThemeCard
          name="Christmas"
          palette={BUILT_IN_THEMES.xmas.palette}
          logo={BUILT_IN_THEMES.xmas.logo}
          active={theme.active === 'xmas'}
          disabled={pick.isPending}
          onPick={() => choose('xmas')}
        />
        <ThemeCard
          name="Custom"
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
        <Field label="Describe a custom theme" hint="The AI draws a mascot from this, and the colours come from the mascot. It switches on when it is ready.">
          <TextArea
            value={draft}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={CUSTOM_PROMPT_MAX}
            rows={2}
            className="min-h-20"
            placeholder="A spooky Halloween night with a grumpy vampire pumpkin"
            disabled={!aiOn}
          />
        </Field>
        {!aiOn && <p className="text-sm font-semibold text-ink-soft">Custom themes need AI. Add OPENAI_API_KEY or GEMINI_API_KEY to .env and restart the server.</p>}
        {custom.status === 'failed' && <ErrorNote error={new Error(`The theme didn't work: ${custom.error}`)} />}
        <Button type="submit" variant="grape" className="self-start" disabled={!aiOn || drawing || draft.trim().length < 3}>
          <Sparkles className={cn('size-5', drawing && 'animate-pulse-hot')} strokeWidth={2.75} />
          {drawing ? 'Drawing your theme… about a minute' : custom.palette ? 'Generate a new custom theme' : 'Generate custom theme'}
        </Button>
        <ErrorNote error={generate.error ?? pick.error} />
      </form>
    </Panel>
  );
}
