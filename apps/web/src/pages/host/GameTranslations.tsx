import { type Language, GAME_TRANSLATED_FIELDS, LANGUAGE_INFO, contentFingerprint, type Game } from '@playgiving/shared';
import { Languages, Pencil, RefreshCw, Save } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { entityQueries, useApi, useSettings } from '../../api/queries.ts';
import { useI18n, useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote, Field, TextArea, TextInput } from '../../ui/fields.tsx';
import { Chip, Panel } from '../../ui/Panel.tsx';
import { SECTION_SCROLL } from '../../ui/SectionNav.tsx';
import { TranslationProgress } from './TranslationProgress.tsx';

/** One language's version of the game, written or fixed by the host; starts from what readers see now. */
function TranslationForm({
  game,
  language,
  initial,
  onDone,
}: {
  game: Game;
  language: Language;
  initial: Record<'name' | 'instructions', string>;
  onDone: () => void;
}) {
  const t = useT();
  const save = useApi('setGameTranslation');
  const [text, setText] = useState(initial);
  const { locale, dir } = LANGUAGE_INFO[language];
  const set = (field: keyof typeof text) => (e: { target: { value: string } }) => setText({ ...text, [field]: e.target.value });
  return (
    <form
      className="mt-2 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ params: { id: game.id }, body: { language, ...text } }, { onSuccess: onDone });
      }}
    >
      <Field label={t.editor.name}>
        <TextInput lang={locale} dir={dir} value={text.name} onChange={set('name')} maxLength={80} />
      </Field>
      <Field label={t.editor.instructions}>
        <TextArea lang={locale} dir={dir} value={text.instructions} onChange={set('instructions')} maxLength={5000} rows={6} />
      </Field>
      <ErrorNote error={save.error} />
      <div className="flex gap-2">
        <Button type="submit" variant="go" disabled={save.isPending || !text.name.trim()}>
          <Save className="size-5" strokeWidth={2.75} />
          {t.common.save}
        </Button>
        <Button variant="plain" onClick={onDone}>
          {t.common.cancel}
        </Button>
      </div>
    </form>
  );
}

/** One language: what readers of it see, and the host's way to write or fix it. */
function TranslationRow({ game, language, source, waiting }: { game: Game; language: Language; source: string; waiting: string }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const translation = game.translations[language];
  const shown = translation && (translation.edited || translation.source === source) ? translation : null;
  // The host's own translation of an older version of the game opens by itself, so its notice is seen.
  const outdated = Boolean(shown?.edited && shown.source !== source);
  const { name, locale, dir } = LANGUAGE_INFO[language];
  return (
    <details className="rounded-2xl border-[3px] border-ink/30 bg-paper px-3 py-2" open={editing || outdated || undefined}>
      <summary className="cursor-pointer font-display text-lg">
        <span lang={locale}>{name}</span>
        {shown && (
          <span lang={locale} dir={dir}>
            {' · '}
            {shown.name}
          </span>
        )}
        {shown?.edited && <Chip className="ms-2 bg-gold px-2 py-0.5 align-middle font-sans text-xs">{t.editor.translations.editedBadge}</Chip>}
      </summary>
      {editing ? (
        <TranslationForm
          game={game}
          language={language}
          initial={shown ?? { name: game.name, instructions: game.instructions }}
          onDone={() => setEditing(false)}
        />
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          {shown ? (
            <div lang={locale} dir={dir} className="flex flex-col gap-1.5">
              <p className="font-display text-xl">{shown.name}</p>
              <p className="whitespace-pre-line">{shown.instructions || t.editor.translations.empty}</p>
            </div>
          ) : (
            <p className="text-sm font-semibold text-ink-soft">{waiting}</p>
          )}
          {outdated && <p className="text-sm font-semibold text-cranberry">{t.editor.translations.outdated}</p>}
          <Button variant="plain" size="sm" className="self-start" onClick={() => setEditing(true)}>
            <Pencil className="size-4" strokeWidth={2.75} />
            {shown ? t.editor.translations.edit : t.editor.translations.writeOwn}
          </Button>
        </div>
      )}
    </details>
  );
}

/**
 * The game's name and instructions in each language the room translates into: the AI's, or the host's own.
 * Regenerating replaces them all, so it warns first when that would throw away the host's own.
 */
export function TranslationsSection({ game }: { game: Game }) {
  const { t, locale } = useI18n();
  const settings = useSettings().data;
  const regenerate = useApi('regenerateGameTranslations');
  const [sheet, ask] = useConfirm();
  const targets = settings ? settings.translationLanguages.filter((l) => l !== settings.language) : [];
  const status = useQuery({ ...entityQueries.translations, enabled: targets.length > 0 }).data;
  if (!settings || targets.length === 0) return null;
  const source = contentFingerprint(
    settings.language,
    GAME_TRANSLATED_FIELDS.map((f) => game[f]),
  );
  const edited = targets.filter((language) => game.translations[language]?.edited);
  const run = () => regenerate.mutate({ params: { id: game.id } });
  const onRegenerate = () =>
    edited.length === 0
      ? run()
      : ask({
          title: t.editor.translations.regenerateTitle,
          body: t.editor.translations.regenerateBody(new Intl.ListFormat(locale).format(edited.map((l) => LANGUAGE_INFO[l].name))),
          confirm: t.editor.translations.regenerateConfirm,
          variant: 'danger',
          onConfirm: run,
        });
  return (
    <Panel id="game-translations" className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 text-2xl">
          <Languages className="size-6" strokeWidth={2.75} />
          {t.editor.translations.title}
        </h2>
        {status?.available && (
          <Button variant="plain" size="sm" disabled={regenerate.isPending} onClick={onRegenerate}>
            <RefreshCw className="size-4" strokeWidth={2.75} />
            {t.editor.translations.regenerate}
          </Button>
        )}
      </div>
      <p className="text-sm font-semibold text-ink-soft">{t.editor.translations.hint}</p>
      {status && (status.running || status.error) && <TranslationProgress status={status} />}
      {targets.map((language) => (
        <TranslationRow
          key={language}
          game={game}
          language={language}
          source={source}
          waiting={status && !status.available ? t.editor.translations.unavailable : t.editor.translations.pending}
        />
      ))}
      <ErrorNote error={regenerate.error} />
      {sheet}
    </Panel>
  );
}
