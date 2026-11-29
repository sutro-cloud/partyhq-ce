import { JOIN_MESSAGE_MAX, LANGUAGE_INFO, LANGUAGES, type AiFeatures, type Language, type Settings } from '@playgiving/shared';
import { ExternalLink, Minus, Music, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { entityQueries, useApi, useHealth, useSettings } from '../../api/queries.ts';
import { Interpolate, useT } from '../../i18n/index.ts';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ChoiceField, Field, Select, TextArea, TextInput } from '../../ui/fields.tsx';
import { FloatingSave } from '../../ui/FloatingSave.tsx';
import { Loading } from '../../ui/misc.tsx';
import { Panel, SectionTitle } from '../../ui/Panel.tsx';
import { SongPicker } from '../../ui/SongPicker.tsx';
import { PartyPhotos } from './PartyPhotos.tsx';
import { ResetScores } from './ResetScores.tsx';
import { ThemePicker } from './ThemePicker.tsx';
import { SECTION_SCROLL, SettingsNav, sectionId } from './SettingsNav.tsx';
import { TranslationProgress } from './TranslationProgress.tsx';

const MAX_PLACES = 12;
const MAX_POINTS = 1000;

/** Spells out what the table means with the host's own numbers, so it updates as they edit. */
function PointsExample({ pointsByRank }: { pointsByRank: number[] }) {
  const t = useT();
  const [first = 0, second = 0] = pointsByRank;
  const bold = (n: number) => <span className="text-ink">{t.settings.points(n)}</span>;
  return (
    <ul className="flex flex-col gap-1.5 rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">
      <li>
        {pointsByRank.length > 1 ? (
          <Interpolate
            text={t.settings.exampleTwoPlaces}
            values={{ first: t.common.ordinal(1), firstPoints: bold(first), second: t.common.ordinal(2), secondPoints: bold(second) }}
          />
        ) : (
          <Interpolate text={t.settings.exampleOnePlace} values={{ first: t.common.ordinal(1), firstPoints: bold(first) }} />
        )}
      </li>
      <li>{t.settings.exampleTies}</li>
      <li>{t.settings.exampleBelow}</li>
      <li>{t.settings.exampleRecalculates}</li>
    </ul>
  );
}

/** The fields this form edits; the songs and the party photos' switch save on their own, right away. */
type Draft = Omit<Settings, SongSlot | 'podiumPhotos'>;
const toDraft = ({ defaultMusic: _default, podiumMusic: _podium, lobbyMusic: _lobby, tourMusic: _tour, podiumPhotos: _photos, ...rest }: Settings): Draft =>
  rest;

/** Where the AI translations of the host's words stand, once there are languages to translate into. */
function TranslationStatusLine({ translating }: { translating: boolean }) {
  const status = useQuery({ ...entityQueries.translations, enabled: translating }).data;
  const run = useApi('runTranslations');
  if (!translating || !status) return null;
  return <TranslationProgress status={status} onRetry={() => run.mutate()} retrying={run.isPending} />;
}

/** The room's language, and the languages the host's own words are translated into. */
function LanguageSettings({ draft, saved, onChange }: { draft: Draft; saved: Settings; onChange: (changes: Partial<Draft>) => void }) {
  const t = useT();
  const toggle = (language: Language) =>
    onChange({
      translationLanguages: draft.translationLanguages.includes(language)
        ? draft.translationLanguages.filter((l) => l !== language)
        : [...draft.translationLanguages, language],
    });
  return (
    <Panel id={sectionId('language')} className={cn('flex flex-col gap-4 lg:col-span-2', SECTION_SCROLL)}>
      <div>
        <h2 className="text-2xl">{t.settings.languageTitle}</h2>
      </div>
      <TranslationStatusLine translating={saved.translationLanguages.length > 0} />
      <Field label={t.settings.roomLanguage} hint={t.settings.roomLanguageHint}>
        <Select
          value={draft.language}
          onChange={(e) => {
            const language = e.target.value as Language;
            onChange({ language, translationLanguages: draft.translationLanguages.filter((l) => l !== language) });
          }}
        >
          {LANGUAGES.map((language) => (
            <option key={language} value={language}>
              {LANGUAGE_INFO[language].name}
            </option>
          ))}
        </Select>
      </Field>
      <ChoiceField label={t.settings.translateInto} hint={t.settings.translateIntoHint}>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.filter((language) => language !== draft.language).map((language) => {
            const on = draft.translationLanguages.includes(language);
            return (
              <button
                key={language}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(language)}
                className={cn(
                  'min-h-12 rounded-full border-[3px] px-4 font-display text-lg leading-none',
                  on ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/25 bg-paper text-ink-soft',
                )}
              >
                {LANGUAGE_INFO[language].name}
              </button>
            );
          })}
        </div>
      </ChoiceField>
    </Panel>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const t = useT();
  const update = useApi('updateSettings');
  const videosOff = useHealth().data?.ai.videos === false;
  const [draft, setDraft] = useState(() => toDraft(settings));
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(settings));
  const setPoints = (pointsByRank: number[]) => setDraft({ ...draft, pointsByRank });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({ body: draft }, { onSuccess: (saved) => setDraft(toDraft(saved)) });
  };

  return (
    <form id="settings-form" onSubmit={submit} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <LanguageSettings draft={draft} saved={settings} onChange={(changes) => setDraft({ ...draft, ...changes })} />
      <Panel id={sectionId('party')} className={cn('flex flex-col gap-4', SECTION_SCROLL)}>
        <h2 className="text-2xl">{t.settings.partyTitle}</h2>
        <Field label={t.settings.eventTitle} hint={t.settings.eventTitleHint}>
          <TextInput value={draft.eventTitle} onChange={(e) => setDraft({ ...draft, eventTitle: e.target.value })} maxLength={60} />
        </Field>
        <Field label={t.settings.prize} hint={t.settings.prizeHint}>
          <TextArea
            value={draft.prizeText}
            onChange={(e) => setDraft({ ...draft, prizeText: e.target.value })}
            maxLength={200}
            rows={3}
            placeholder={t.settings.prizePlaceholder}
          />
        </Field>
        <Field label={t.settings.reactionCooldown} hint={t.settings.reactionCooldownHint}>
          <div className="flex items-center gap-3">
            <TextInput
              type="number"
              inputMode="numeric"
              min={0}
              max={600}
              value={draft.reactionCooldownSec}
              onChange={(e) => setDraft({ ...draft, reactionCooldownSec: Math.min(600, Math.max(0, Math.floor(Number(e.target.value) || 0))) })}
              className="flex-1 text-center font-display text-2xl"
            />
            <span className="font-semibold text-ink-soft">{t.settings.secondsUnit}</span>
          </div>
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] border-ink bg-paper p-3">
          <input
            type="checkbox"
            checked={draft.superCelebrations}
            onChange={(e) => setDraft({ ...draft, superCelebrations: e.target.checked })}
            className="mt-1 size-6 shrink-0 accent-pumpkin"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-display text-xl">{t.settings.superCelebrations}</span>
            <span className="text-sm font-semibold text-ink-soft">{t.settings.superCelebrationsHint}</span>
            {videosOff && <span className="text-sm font-semibold text-cranberry">{t.settings.superCelebrationsOff}</span>}
          </span>
        </label>
      </Panel>

      <Panel id={sectionId('points')} className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
        <div>
          <h2 className="text-2xl">{t.settings.pointsTitle}</h2>
          <p className="text-ink-soft">{t.settings.pointsBlurb}</p>
        </div>
        <PointsExample pointsByRank={draft.pointsByRank} />
        <ol className="flex flex-col gap-2">
          {draft.pointsByRank.map((points, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="w-14 font-display text-2xl">{t.common.ordinal(i + 1)}</span>
              <TextInput
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_POINTS}
                value={points}
                aria-label={t.settings.pointsForPlace(t.common.ordinal(i + 1))}
                onChange={(e) =>
                  setPoints(draft.pointsByRank.map((p, k) => (k === i ? Math.min(MAX_POINTS, Math.max(0, Math.floor(Number(e.target.value) || 0))) : p)))
                }
                className="flex-1 text-center font-display text-2xl"
              />
              <span className="font-semibold text-ink-soft">{t.settings.pointsUnit}</span>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="plain" size="sm" disabled={draft.pointsByRank.length <= 1} onClick={() => setPoints(draft.pointsByRank.slice(0, -1))}>
            <Minus className="size-4" strokeWidth={3.5} />
            {t.settings.removePlace}
          </Button>
          <Button variant="plain" size="sm" disabled={draft.pointsByRank.length >= MAX_PLACES} onClick={() => setPoints([...draft.pointsByRank, 0])}>
            <Plus className="size-4" strokeWidth={3.5} />
            {t.settings.addPlace}
          </Button>
        </div>
      </Panel>

      <Panel id={sectionId('joining')} className={cn('flex flex-col gap-4', SECTION_SCROLL)}>
        <div>
          <h2 className="text-2xl">{t.settings.joiningTitle}</h2>
          <p className="text-ink-soft">{t.settings.joiningBlurb}</p>
        </div>
        <Field label={t.settings.wifiName} hint={t.settings.wifiNameHint}>
          <TextInput
            value={draft.wifiName}
            onChange={(e) => setDraft({ ...draft, wifiName: e.target.value })}
            maxLength={32}
            autoComplete="off"
            placeholder={t.settings.wifiNamePlaceholder}
          />
        </Field>
        <Field label={t.settings.wifiPassword} hint={t.settings.wifiPasswordHint}>
          <TextInput
            value={draft.wifiPassword}
            onChange={(e) => setDraft({ ...draft, wifiPassword: e.target.value })}
            maxLength={63}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </Field>
        <Field label={t.settings.joinMessage} hint={t.settings.joinMessageHint(draft.joinMessage.length, JOIN_MESSAGE_MAX)}>
          <TextArea
            value={draft.joinMessage}
            onChange={(e) => setDraft({ ...draft, joinMessage: e.target.value })}
            maxLength={JOIN_MESSAGE_MAX}
            rows={2}
            className="min-h-20"
            placeholder={t.settings.joinMessagePlaceholder}
          />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] border-ink bg-paper p-3">
          <input
            type="checkbox"
            checked={draft.pickNameAtLogin}
            onChange={(e) => setDraft({ ...draft, pickNameAtLogin: e.target.checked })}
            className="mt-1 size-6 shrink-0 accent-pumpkin"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-display text-xl">{t.settings.pickNameAtLogin}</span>
            <span className="text-sm font-semibold text-ink-soft">{t.settings.pickNameAtLoginHint}</span>
          </span>
        </label>
      </Panel>

      <FloatingSave
        dirty={dirty}
        form="settings-form"
        label={t.settings.saveSettings}
        pending={update.isPending}
        disabled={!draft.eventTitle.trim()}
        error={update.error}
      />
    </form>
  );
}

type SongSlot = 'defaultMusic' | 'podiumMusic' | 'lobbyMusic' | 'tourMusic';

/** The songs Settings holds, each with its own panel and routes; their words are in `t.settings.songs`. */
const SONGS = {
  defaultMusic: {
    routes: { upload: 'uploadDefaultMusic', link: 'setDefaultMusicLink', remove: 'deleteDefaultMusic' },
  },
  podiumMusic: {
    routes: { upload: 'uploadPodiumMusic', link: 'setPodiumMusicLink', remove: 'deletePodiumMusic' },
  },
  lobbyMusic: {
    routes: { upload: 'uploadLobbyMusic', link: 'setLobbyMusicLink', remove: 'deleteLobbyMusic' },
  },
  tourMusic: {
    routes: { upload: 'uploadTourMusic', link: 'setTourMusicLink', remove: 'deleteTourMusic' },
  },
} as const;

function SettingsSong({ slot, settings }: { slot: SongSlot; settings: Settings }) {
  const t = useT();
  const song = SONGS[slot];
  const words = t.settings.songs[slot];
  const upload = useApi(song.routes.upload);
  const link = useApi(song.routes.link);
  const remove = useApi(song.routes.remove);
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl">
        <Music className="size-6" strokeWidth={2.75} />
        {words.title}
      </h2>
      <p className="text-ink-soft">{words.blurb}</p>
      <SongPicker
        song={settings[slot]}
        busy={upload.isPending || link.isPending || remove.isPending}
        error={upload.error ?? link.error ?? remove.error}
        removeLabel={words.remove}
        onFile={(file) => upload.mutate({ body: file })}
        onLink={(url, done) => link.mutate({ body: { url } }, { onSuccess: done })}
        onRemove={() => remove.mutate({})}
      />
    </Panel>
  );
}

/** Which AI features this room is missing, and that only its admin can turn them on, with the room owner's keys. */
function AiOffNotice() {
  const t = useT();
  const ai = useHealth().data?.ai;
  const off = ai ? AI_FEATURES.filter((feature) => !ai[feature]) : [];
  if (off.length === 0) return null;
  return (
    <Panel className="flex flex-col gap-2 border-gold">
      <h2 className="text-2xl">{t.settings.aiOffTitle}</h2>
      <p className="font-semibold">{t.settings.aiOffBody}</p>
      <ul className="list-disc ps-6 font-semibold text-ink-soft">
        {off.map((feature) => (
          <li key={feature}>{t.settings.aiOffFeatures[feature]}</li>
        ))}
      </ul>
      <p className="text-ink-soft">{t.settings.aiOffHowTo}</p>
      <a href="/admin" target="_blank" rel="noreferrer" className="self-start font-display text-lg underline">
        {t.settings.openAdminPortal}
      </a>
    </Panel>
  );
}

const AI_FEATURES = ['avatars', 'translations', 'voices', 'videos'] as const satisfies readonly (keyof AiFeatures)[];

export function SettingsPage() {
  const t = useT();
  const settings = useSettings().data;
  if (!settings) return <Loading />;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle className="text-3xl sm:text-4xl">{t.settings.title}</SectionTitle>
        {/* Rooms, their names and host PINs, and the AI keys live in the admin portal; a new tab keeps the game open here. */}
        <LinkButton to="/admin" target="_blank" rel="noreferrer" variant="plain" size="sm">
          <ExternalLink className="size-4" strokeWidth={2.75} /> {t.settings.openAdminPortal}
        </LinkButton>
      </div>
      <SettingsNav />
      <AiOffNotice />
      <section id={sectionId('theme')} className={SECTION_SCROLL}>
        <ThemePicker />
      </section>
      <SettingsForm settings={settings} />
      <section id={sectionId('songs')} className={cn('flex flex-col gap-4', SECTION_SCROLL)}>
        <SettingsSong slot="defaultMusic" settings={settings} />
        <SettingsSong slot="podiumMusic" settings={settings} />
        <SettingsSong slot="lobbyMusic" settings={settings} />
        <SettingsSong slot="tourMusic" settings={settings} />
      </section>
      <section id={sectionId('photos')} className={SECTION_SCROLL}>
        <PartyPhotos settings={settings} />
      </section>
      <section id={sectionId('reset')} className={SECTION_SCROLL}>
        <ResetScores />
      </section>
    </div>
  );
}
