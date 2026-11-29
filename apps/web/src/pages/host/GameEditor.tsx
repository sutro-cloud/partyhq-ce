import {
  type Language,
  GAME_TRANSLATED_FIELDS,
  LANGUAGE_INFO,
  contentFingerprint,
  CHECKPOINT_RANKINGS,
  GAME_TYPE_INFO,
  GAME_TYPES,
  gameSong,
  isElimination,
  PLAY_MODES,
  defaultPlayMode,
  type PlayMode,
  WORD_MAX,
  wordLimits,
  SCENES,
  hasAnimation,
  SCENE_KEYS,
  parseVideoLink,
  isLibraryMaterial,
  MATERIALS_MAX,
  MAX_TEAM_SIZE,
  materialName,
  materialsStatus,
  type MaterialTranslations,
  videoLinkUrl,
  type CheckpointRanking,
  type Game,
  type GameType,
  type GameId,
  type LiveClock,
  type SceneKey,
} from '@playgiving/shared';
import {
  Check,
  ChevronLeft,
  Clapperboard,
  Languages,
  Lock,
  Music,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { entityQueries, lineup, useApi, useGames, useSettings, useShow } from '../../api/queries.ts';
import { getI18n, useI18n, useT } from '../../i18n/index.ts';
import { SAMPLE_CAST } from '../../stage/cast.ts';
import { Scene } from '../../stage/Scene.tsx';
import { GameVideoPlayer, instructionScale } from '../../stage/views/Overview.tsx';
import { Button } from '../../ui/Button.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { cn } from '../../ui/cn.ts';
import { ChoiceField, ErrorNote, Field, Segmented, Select, TextArea, TextInput } from '../../ui/fields.tsx';
import { EmojiField } from '../../ui/EmojiField.tsx';
import { FileDrop } from '../../ui/FileDrop.tsx';
import { SongPicker, SongPreview } from '../../ui/SongPicker.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Chip, Panel } from '../../ui/Panel.tsx';
import { FloatingSave } from '../../ui/FloatingSave.tsx';
import { SECTION_SCROLL, SectionNav } from '../../ui/SectionNav.tsx';
import { LineupPicker, lineupSummary } from './Lineup.tsx';
import { RoundRobinExplainer } from './RoundRobinExplainer.tsx';
import { TranslationProgress } from './TranslationProgress.tsx';

/** Quick picks for a game's badge; the picker has the rest. */
const BADGE_IDEAS = ['🏆', '🥇', '🎯', '🏁', '🎈', '🥧'] as const;

type Draft = {
  name: string;
  emoji: string;
  instructions: string;
  type: GameType;
  playMode: PlayMode;
  minutes: number;
  seconds: number;
  ranking: CheckpointRanking;
  /** The word pool, one per line. */
  words: string;
  /** Random action's throw-off words, one per line. */
  decoys: string;
  scene: SceneKey;
  videoUrl: string;
  /** `''` for not set, `all`, or a number as typed in the menu. */
  playersPerTeam: string;
};

/** The word pool as typed: one word or phrase per line, blanks and repeats dropped. */
const wordList = (text: string) => [
  ...new Set(
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  ),
];

/** The numbers the players-per-team menu offers: up to a full team. */
const PLAYERS_PER_TEAM_CHOICES = Array.from({ length: MAX_TEAM_SIZE }, (_, i) => i + 1);

const MIN_SECONDS = 5;
const MAX_SECONDS = 3600;
const PREVIEW = { countdownMs: 2000, runMs: 8000, cheerMs: 2500 };

function toDraft(game: Game): Draft {
  return {
    name: game.name,
    emoji: game.emoji,
    instructions: game.instructions,
    type: game.type,
    playMode: game.playMode,
    minutes: Math.floor(game.durationSec / 60),
    seconds: game.durationSec % 60,
    ranking: game.ranking,
    words: game.words.join('\n'),
    decoys: game.decoys.join('\n'),
    scene: game.scene,
    videoUrl: !game.video ? '' : game.video.kind === 'file' ? (game.video.source ?? '') : videoLinkUrl(game.video),
    playersPerTeam: game.playersPerTeam === null ? '' : String(game.playersPerTeam),
  };
}

/** A short fake game on a loop, so the picker shows every stage of the animation. */
function previewClock(): LiveClock {
  const { countdownMs, runMs, cheerMs } = PREVIEW;
  const t = performance.now() % (countdownMs + runMs + cheerMs);
  if (t < countdownMs) return { stage: 'countdown', count: Math.ceil((countdownMs - t) / 1000), untilGoMs: countdownMs - t, durationMs: runMs };
  const elapsedMs = t - countdownMs;
  if (elapsedMs >= runMs) return { stage: 'timeup', durationMs: runMs };
  return { stage: 'running', elapsedMs, remainingMs: runMs - elapsedMs, durationMs: runMs, progress: elapsedMs / runMs };
}

/** A miniature of the TV overview. Container units stand in for the TV's vmin, so the type scales exactly as it will on screen. */
function TvPreview({ name, instructions }: { name: string; instructions: string }) {
  const t = useT();
  const text = instructions.trim() || t.editor.tvInstructionsFallback;
  return (
    <div className="overflow-hidden rounded-2xl border-[3px] border-ink bg-ink p-1.5">
      {/* The padding lives on the inner box: an element's own cq units ignore its own container. */}
      <div className="@container-[size] aspect-video overflow-hidden rounded-xl backdrop-sky">
        <div className="flex size-full flex-col gap-[2.5cqmin] p-[4cqmin]">
          <p className="shrink-0 truncate text-center font-display leading-none text-gold ink-outline" style={{ fontSize: '11cqmin' }}>
            {name || t.editor.tvNameFallback}
          </p>
          <div className="min-h-0 flex-1 overflow-hidden rounded-[3.5cqmin] border-[0.55cqmin] border-ink bg-cream px-[4cqmin] py-[3cqmin]">
            <p className="font-display leading-none text-pumpkin-deep" style={{ fontSize: '3.4cqmin' }}>
              {t.editor.tvHowToPlay}
            </p>
            <p className="mt-[1.2cqmin] leading-[1.22] font-semibold whitespace-pre-line" style={{ fontSize: `${instructionScale(text)}cqmin` }}>
              {text}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function NumberField({ label, value, onChange, max }: { label: string; value: number; onChange: (value: number) => void; max: number }) {
  return (
    <Field label={label} className="flex-1">
      <TextInput
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
        className="text-center font-display text-2xl"
      />
    </Field>
  );
}

function VideoSection({ game, draft, setDraft }: { game: Game; draft: Draft; setDraft: (draft: Draft) => void }) {
  const t = useT();
  const upload = useApi('uploadGameVideo');
  const removeFile = useApi('deleteGameVideo');
  const update = useApi('updateGame');
  const [mode, setMode] = useState<'link' | 'file'>(game.video?.kind === 'file' && !game.video.source ? 'file' : 'link');
  const params = { id: game.id };
  const link = draft.videoUrl.trim();
  const linkBad = link !== '' && parseVideoLink(link) === null;
  const instagram = parseVideoLink(link)?.kind === 'instagram';

  const removeVideo = () => {
    if (game.video?.kind === 'file') removeFile.mutate({ params });
    else update.mutate({ params, body: { videoUrl: null } }, { onSuccess: () => setDraft({ ...draft, videoUrl: '' }) });
  };

  return (
    <Panel id="game-video" className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
      <h2 className="flex items-center gap-2 text-2xl">
        <Clapperboard className="size-6" strokeWidth={2.75} />
        {t.editor.videoTitle}
      </h2>
      {game.video && (
        <>
          <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />
          <InstagramStatus video={game.video} retry={() => update.mutate({ params, body: { videoUrl: link } })} busy={update.isPending} />
          <Button variant="plain" size="sm" disabled={removeFile.isPending || update.isPending} onClick={removeVideo}>
            <Trash2 className="size-4" strokeWidth={2.75} />
            {t.editor.removeVideo}
          </Button>
        </>
      )}
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'link', label: t.editor.videoModeLink },
          { value: 'file', label: t.editor.videoModeFile },
        ]}
      />
      {mode === 'link' ? (
        <Field
          label={t.editor.videoLink}
          hint={
            linkBad ? (
              <span className="font-semibold text-cranberry">{t.editor.videoLinkBad}</span>
            ) : instagram ? (
              t.editor.videoLinkInstagram
            ) : (
              t.editor.videoLinkHint
            )
          }
        >
          <TextInput
            value={draft.videoUrl}
            onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
            placeholder={t.editor.videoLinkPlaceholder}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </Field>
      ) : (
        <FileDrop
          kind="video"
          label={t.editor.videoUpload}
          hint={t.editor.videoUploadHint}
          icon={<Clapperboard className="size-6" strokeWidth={2.75} />}
          busy={upload.isPending}
          onFile={(file) => upload.mutate({ params, body: file })}
        />
      )}
      <ErrorNote error={upload.error ?? removeFile.error ?? update.error} />
    </Panel>
  );
}

/** Where an Instagram video stands: downloading, failed (with why and a retry), or downloaded and fully controllable. */
function InstagramStatus({ video, retry, busy }: { video: NonNullable<Game['video']>; retry: () => void; busy: boolean }) {
  const t = useT();
  const note = 'rounded-2xl border-2 px-3 py-2 text-sm font-semibold';
  if (video.kind === 'file' && video.source) {
    return <p className={cn(note, 'border-ink/30 bg-paper text-ink-soft')}>{t.editor.instagramDownloaded}</p>;
  }
  if (video.kind !== 'instagram') return null;
  if (video.download.status === 'downloading') {
    return <p className={cn(note, 'animate-pulse border-ink/30 bg-paper text-ink-soft')}>{t.editor.instagramDownloading}</p>;
  }
  return (
    <div className={cn(note, 'flex flex-col gap-2 border-cranberry bg-paper text-ink')}>
      <span>{t.editor.instagramFailed(getI18n().stored(video.download.error))}</span>
      <Button variant="plain" size="sm" className="self-start" disabled={busy} onClick={retry}>
        {t.common.tryAgain}
      </Button>
    </div>
  );
}

/**
 * The game's song: its own (an upload or a YouTube link), else the default from Settings, or none
 * at all when the host turns music off for this game.
 */
function MusicSection({ game, type }: { game: Game; type: GameType }) {
  const t = useT();
  const show = useShow();
  const update = useApi('updateGame');
  const upload = useApi('uploadGameMusic');
  const link = useApi('setGameMusicLink');
  const remove = useApi('deleteGameMusic');
  const params = { id: game.id };
  const fallback = show?.settings.defaultMusic ?? null;
  const song = show ? gameSong(game, show.settings) : game.music;
  return (
    <Panel id="game-music" className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
      <h2 className="flex items-center gap-2 text-2xl">
        <Music className="size-6" strokeWidth={2.75} />
        {t.editor.songTitle}
      </h2>
      <Segmented
        value={game.noMusic ? 'off' : 'on'}
        onChange={(value) => update.mutate({ params, body: { noMusic: value === 'off' } })}
        options={[
          { value: 'on', label: t.editor.musicOn },
          { value: 'off', label: t.editor.musicOff },
        ]}
      />
      {type === 'hotpotato' && !song ? (
        <p className="font-semibold text-cranberry">{game.noMusic ? t.editor.hotPotatoMusicOff : t.editor.hotPotatoNeedsSong}</p>
      ) : game.noMusic ? (
        <p className="text-ink-soft">{t.editor.noMusicNote}</p>
      ) : (
        <p className="text-ink-soft">{type === 'hotpotato' ? t.editor.musicHotPotato : t.editor.musicLoops}</p>
      )}
      {!game.noMusic && (
        <>
          {!game.music && (
            <div className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2">
              <p className="font-semibold">{fallback ? t.editor.playingDefault : t.editor.noSongYet}</p>
              {fallback && (
                <div className="mt-2 flex flex-col gap-2">
                  <SongPreview song={fallback} />
                </div>
              )}
            </div>
          )}
          <SongPicker
            song={game.music}
            busy={upload.isPending || link.isPending || remove.isPending}
            error={upload.error ?? link.error ?? remove.error}
            removeLabel={fallback ? t.editor.removeUseDefault : t.editor.removeSong}
            onFile={(file) => upload.mutate({ params, body: file })}
            onLink={(url, done) => link.mutate({ params, body: { url } }, { onSuccess: done })}
            onRemove={() => remove.mutate({ params })}
          />
        </>
      )}
      <ErrorNote error={update.error} />
    </Panel>
  );
}

/**
 * The voice the TV reads each saved action and throw-off word in, so the host can hear it before the
 * party. New ones get theirs a moment after saving.
 */
function ActionVoices({ game }: { game: Game }) {
  const t = useT();
  const play = (url: string) => void new Audio(url).play().catch(() => {});
  const all = [...game.words, ...game.decoys];
  const ready = all.filter((word) => game.speech[word]).length;
  const group = (label: string, words: string[]) =>
    words.length > 0 && (
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-full ps-1 text-sm font-semibold text-ink-soft">{label}</span>
        {words.map((word) => {
          const clip = game.speech[word];
          return (
            <button
              key={word}
              type="button"
              disabled={!clip}
              onClick={() => clip && play(clip)}
              className={cn(
                'flex min-h-11 items-center gap-1.5 rounded-full border-[2.5px] border-ink px-3 font-display text-base leading-none',
                clip ? 'bg-paper shadow-hard-sm active:translate-y-[2px] active:shadow-none' : 'border-dashed border-ink/40 text-ink-soft',
              )}
            >
              {clip ? <Volume2 className="size-4" strokeWidth={3} /> : <span aria-hidden>🎙️</span>}
              {word}
            </button>
          );
        })}
      </div>
    );
  return (
    <div className="flex flex-col gap-1.5">
      <span className="ps-1 font-display text-lg leading-none">{t.editor.voicesTitle}</span>
      {group(t.editor.actions, game.words)}
      {group(t.editor.throwOffWords, game.decoys)}
      <p className="ps-1 text-sm text-ink-soft">{ready === all.length ? t.editor.voicesReady : t.editor.voicesMaking(all.length - ready)}</p>
    </div>
  );
}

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
function TranslationsSection({ game }: { game: Game }) {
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

/**
 * The game's checklist of materials. Each change saves at once, like the lineup: the host ticks items off while
 * gathering them, often away from the rest of the form.
 */
function MaterialsSection({ game }: { game: Game }) {
  const t = useT();
  const { language } = useI18n();
  const [confirmSheet, ask] = useConfirm();
  const update = useApi('updateGame');
  const [name, setName] = useState('');
  const [perTeam, setPerTeam] = useState(false);
  type Edit = { id?: string; name: string; perTeam: boolean; ready: boolean; translations?: MaterialTranslations };
  // While a change saves, the list shows it already.
  const shown: Edit[] = (update.isPending && update.variables?.body.materials) || game.materials;
  const status = materialsStatus(game.materials);
  const save = (materials: Edit[], onSuccess?: () => void) => update.mutate({ params: { id: game.id }, body: { materials } }, { onSuccess });
  const fromLibrary = game.materials.some(isLibraryMaterial);
  // The library's items become the host's own, in the language they read now; from then on they can change them.
  const customize = () =>
    ask({
      title: t.editor.materials.customizeTitle,
      body: t.editor.materials.customizeBody(LANGUAGE_INFO[language].name),
      confirm: t.editor.materials.customize,
      onConfirm: () =>
        save(
          game.materials.map(({ translations: _translations, ...material }) => ({
            ...material,
            name: materialName({ name: material.name, translations: _translations }, language),
          })),
        ),
    });
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || update.isPending) return;
    save([...game.materials, { name: name.trim(), perTeam, ready: false }], () => (setName(''), setPerTeam(false)));
  };
  return (
    <Panel id="game-materials" className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
      <h2 className="flex items-center gap-2 text-2xl">
        {status && status.ready === status.total ? <PackageCheck className="size-6" strokeWidth={2.75} /> : <Package className="size-6" strokeWidth={2.75} />}
        {t.editor.materials.title}
        {status && (
          <span className="ms-auto font-sans text-base font-semibold text-ink-soft">
            {status.ready === status.total ? t.editor.materials.allReady : t.editor.materials.count(status.ready, status.total)}
          </span>
        )}
      </h2>
      {shown.length === 0 && <p className="text-sm font-semibold text-ink-soft">{t.editor.materials.hint}</p>}
      {shown.length > 0 && (
        <ul className="flex flex-col gap-2">
          {shown.map((material, i) => (
            <li key={material.id ?? `new-${i}`} className="flex items-center gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={material.ready}
                disabled={!material.id}
                onClick={() => save(game.materials.map((m) => (m.id === material.id ? { ...m, ready: !m.ready } : m)))}
                className={cn(
                  'flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl border-[2.5px] px-3 py-2 text-start',
                  material.ready ? 'border-ink/30 bg-leaf/15' : 'border-ink bg-paper shadow-hard-sm',
                )}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-ink',
                    material.ready ? 'bg-leaf' : 'bg-cream',
                  )}
                >
                  {material.ready && <Check className="size-5" strokeWidth={4} />}
                </span>
                <span className={cn('min-w-0 flex-1 font-semibold leading-snug', material.ready && 'text-ink-soft line-through')}>
                  {materialName(material, language)}
                </span>
                {material.perTeam && <Chip className="shrink-0 px-2 py-0.5 text-xs">{t.editor.materials.perTeam}</Chip>}
              </button>
              {isLibraryMaterial(material) ? (
                // A library item can't be removed until the list is customized: it reads in every host's language.
                <span
                  className="flex size-11 shrink-0 items-center justify-center text-ink-soft/60"
                  title={t.editor.materials.fromLibrary}
                  role="img"
                  aria-label={t.editor.materials.fromLibrary}
                >
                  <Lock className="size-4" strokeWidth={2.75} />
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={t.editor.materials.remove(materialName(material, language))}
                  disabled={!material.id}
                  onClick={() => save(game.materials.filter((m) => m.id !== material.id))}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-oat hover:text-ink"
                >
                  <X className="size-5" strokeWidth={3} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* A list with library items changes only after Customize, adding included. */}
      {!fromLibrary && game.materials.length >= MATERIALS_MAX && (
        <p className="text-sm font-semibold text-ink-soft">{t.editor.materials.full(MATERIALS_MAX)}</p>
      )}
      {!fromLibrary && game.materials.length < MATERIALS_MAX && (
        <form onSubmit={add} className="flex flex-col gap-2">
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder={t.editor.materials.placeholder}
            aria-label={t.editor.materials.newItem}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex min-h-11 items-center gap-2 font-semibold">
              <input type="checkbox" checked={perTeam} onChange={(e) => setPerTeam(e.target.checked)} className="size-5 accent-[var(--color-pumpkin)]" />
              {t.editor.materials.perTeamToggle}
            </label>
            <Button type="submit" size="sm" disabled={!name.trim() || update.isPending}>
              <Plus className="size-4" strokeWidth={3} />
              {t.editor.materials.add}
            </Button>
          </div>
        </form>
      )}
      {fromLibrary && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="min-w-0 flex-1 text-sm font-semibold text-ink-soft">{t.editor.materials.libraryNote}</p>
          <Button variant="plain" size="sm" disabled={update.isPending} onClick={customize}>
            <Pencil className="size-4" strokeWidth={2.75} />
            {t.editor.materials.customize}
          </Button>
        </div>
      )}
      <ErrorNote error={update.error} />
      {confirmSheet}
    </Panel>
  );
}

function LineupSection({ game }: { game: Game }) {
  const t = useT();
  const show = useShow();
  return (
    <Panel id="game-players" className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
      <h2 className="flex items-center gap-2 text-2xl">
        <Users className="size-6" strokeWidth={2.75} />
        {t.editor.whoPlays}
        <span className="ms-auto font-sans text-base font-semibold text-ink-soft">{lineupSummary(game, t)}</span>
      </h2>
      {show ? <LineupPicker key={JSON.stringify(game.participants)} game={game} show={show} /> : <Loading />}
    </Panel>
  );
}

function GameEditor({ game }: { game: Game }) {
  const t = useT();
  const update = useApi('updateGame');
  const remove = useApi('deleteGame');
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => toDraft(game));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const saved = toDraft(game);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const durationSec = draft.minutes * 60 + draft.seconds;
  const durationOk = durationSec >= MIN_SECONDS && durationSec <= MAX_SECONDS;
  const linkOk = draft.videoUrl.trim() === '' || parseVideoLink(draft.videoUrl) !== null;
  const show = useShow();
  const words = wordList(draft.words);
  const decoys = wordList(draft.decoys);
  const limits = wordLimits(draft.type);
  const tooLong = (list: string[], max: number) => list.length > max || list.some((word) => word.length > WORD_MAX);
  const wordsBad = tooLong(words, limits.words);
  const decoysBad = tooLong(decoys, limits.decoys);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft({ ...draft, [key]: value });

  const animated = hasAnimation(draft.type, draft.playMode);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const linkChanged = draft.videoUrl.trim() !== saved.videoUrl;
    update.mutate(
      {
        params: { id: game.id },
        body: {
          name: draft.name,
          emoji: draft.emoji,
          instructions: draft.instructions,
          type: draft.type,
          playMode: draft.playMode,
          durationSec,
          ranking: draft.ranking,
          words,
          decoys,
          scene: draft.scene,
          playersPerTeam: draft.playersPerTeam === '' ? null : draft.playersPerTeam === 'all' ? 'all' : Number(draft.playersPerTeam),
          // Only sent when edited: a link replaces an uploaded file on the server.
          ...(linkChanged ? { videoUrl: draft.videoUrl.trim() || null } : {}),
        },
      },
      { onSuccess: (fresh) => setDraft(toDraft(fresh)) },
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20">
      <Link to="/host/games" className="inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline">
        <ChevronLeft className="size-6" strokeWidth={3.5} />
        {t.editor.allGames}
      </Link>
      <SectionNav
        sections={[
          { id: 'game-details', title: t.editor.detailsTitle },
          ...(animated ? [{ id: 'game-animation', title: t.editor.animation }] : []),
          { id: 'game-video', title: t.editor.videoTitle },
          { id: 'game-music', title: t.editor.songTitle },
          { id: 'game-players', title: t.editor.whoPlays },
          { id: 'game-materials', title: t.editor.materials.title },
          { id: 'game-translations', title: t.editor.translations.title },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <form id="game-form" onSubmit={submit}>
          <Panel id="game-details" className={cn('flex flex-col gap-4', SECTION_SCROLL)}>
            <Field label={t.editor.name}>
              <TextInput value={draft.name} onChange={(e) => set('name', e.target.value)} maxLength={40} />
            </Field>
            <EmojiField label={t.editor.badge} hint={t.editor.badgeHint} value={draft.emoji} ideas={BADGE_IDEAS} onChange={(emoji) => set('emoji', emoji)} />
            <Field label={t.editor.instructions} hint={t.editor.instructionsHint}>
              <TextArea value={draft.instructions} onChange={(e) => set('instructions', e.target.value)} maxLength={4000} rows={6} />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="ps-1 font-display text-lg leading-none">{t.editor.onTheTv}</span>
              <TvPreview name={draft.name} instructions={draft.instructions} />
            </div>
            <ChoiceField label={t.editor.gameType} hint={t.gameTypes[draft.type].summary}>
              {/* A grid, not one row: four types do not fit side by side on a phone. */}
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.editor.gameType}>
                {GAME_TYPES.map((type) => {
                  const selected = type === draft.type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDraft({ ...draft, type, playMode: defaultPlayMode(type) })}
                      className={cn(
                        'flex min-h-14 items-center gap-2 rounded-2xl border-[3px] px-3 text-start font-display text-lg leading-tight',
                        selected ? 'border-ink bg-pumpkin shadow-hard-sm' : 'border-ink/30 bg-paper text-ink-soft',
                      )}
                    >
                      <span className="text-2xl" aria-hidden>
                        {GAME_TYPE_INFO[type].emoji}
                      </span>
                      {t.gameTypes[type].label}
                    </button>
                  );
                })}
              </div>
            </ChoiceField>
            {draft.type !== 'roundrobin' && !isElimination(draft.type) && (
              <ChoiceField label={t.editor.teamsPlay} hint={t.playModes[draft.playMode].summary}>
                <Segmented
                  value={draft.playMode}
                  onChange={(playMode) => set('playMode', playMode)}
                  options={PLAY_MODES.map((mode) => ({ value: mode, label: t.playModes[mode].label }))}
                />
              </ChoiceField>
            )}
            <Field label={t.editor.playersPerTeam} hint={t.editor.playersPerTeamHint}>
              <Select value={draft.playersPerTeam} onChange={(e) => set('playersPerTeam', e.target.value)}>
                <option value="">{t.editor.playersPerTeamUnset}</option>
                <option value="all">{t.editor.playersPerTeamAll}</option>
                {PLAYERS_PER_TEAM_CHOICES.map((n) => (
                  <option key={n} value={String(n)}>
                    {t.adminGames.perTeam(n)}
                  </option>
                ))}
              </Select>
            </Field>
            {/* Random action has no clock: the host shows actions until one team is left. */}
            {draft.type !== 'randomaction' && (
              <div className="flex flex-col gap-1.5">
                <span className="ps-1 font-display text-lg leading-none">{t.gameTypes[draft.type].timeLabel}</span>
                <div className="flex items-start gap-3">
                  <NumberField label={t.editor.minutes} value={draft.minutes} max={60} onChange={(v) => set('minutes', v)} />
                  <NumberField label={t.editor.seconds} value={draft.seconds} max={59} onChange={(v) => set('seconds', v)} />
                </div>
              </div>
            )}
            {!durationOk && <p className="font-semibold text-cranberry">{t.editor.durationRange}</p>}
            {(draft.type === 'guess' || draft.type === 'randomaction') && (
              <Field
                label={draft.type === 'guess' ? t.editor.wordsAndPhrases : t.editor.actions}
                hint={
                  wordsBad ? (
                    <span className="font-semibold text-cranberry">{t.editor.listTooLong(WORD_MAX, limits.words)}</span>
                  ) : draft.type === 'guess' ? (
                    t.editor.wordsHint(words.length)
                  ) : (
                    t.editor.actionsHint(words.length)
                  )
                }
              >
                <TextArea
                  value={draft.words}
                  onChange={(e) => set('words', e.target.value)}
                  rows={6}
                  placeholder={draft.type === 'guess' ? t.editor.wordsPlaceholder : t.editor.actionsPlaceholder}
                />
              </Field>
            )}
            {draft.type === 'randomaction' && (
              <Field
                label={t.editor.throwOffOptional}
                hint={
                  decoysBad ? (
                    <span className="font-semibold text-cranberry">{t.editor.listTooLong(WORD_MAX, limits.decoys)}</span>
                  ) : (
                    t.editor.throwOffHint(decoys.length)
                  )
                }
              >
                <TextArea value={draft.decoys} onChange={(e) => set('decoys', e.target.value)} rows={3} placeholder={t.editor.throwOffPlaceholder} />
              </Field>
            )}
            {draft.type === 'randomaction' && game.type === 'randomaction' && game.words.length + game.decoys.length > 0 && <ActionVoices game={game} />}
            {draft.type === 'roundrobin' && (
              <div className="flex flex-col gap-1.5">
                <span className="ps-1 font-display text-lg leading-none">{t.editor.howItRuns}</span>
                <RoundRobinExplainer teams={show ? lineup(show, game).map((r) => r.team) : []} durationSec={durationOk ? durationSec : game.durationSec} />
              </div>
            )}
            {draft.type !== 'roundrobin' && !isElimination(draft.type) && (
              <ChoiceField label={t.editor.places} hint={t.editor.placesHint(t.rankings[draft.ranking].summary)}>
                <Segmented
                  value={draft.ranking}
                  onChange={(ranking) => set('ranking', ranking)}
                  options={CHECKPOINT_RANKINGS.map((ranking) => ({ value: ranking, label: t.rankings[ranking].label }))}
                />
              </ChoiceField>
            )}
          </Panel>
        </form>
        {animated && (
          <Panel id="game-animation" className={cn('flex flex-col gap-3', SECTION_SCROLL)}>
            <h2 className="text-2xl">{t.editor.animation}</h2>
            <div className="relative aspect-video overflow-hidden rounded-2xl border-[3px] border-ink backdrop-sky">
              <Scene scene={draft.scene} cast={SAMPLE_CAST} getClock={previewClock} className="absolute inset-0" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label={t.editor.animationStyle}>
              {SCENE_KEYS.map((key) => {
                const scene = SCENES[key];
                const selected = key === draft.scene;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => set('scene', key)}
                    className={cn(
                      'flex min-h-20 flex-col items-start gap-0.5 rounded-2xl border-[3px] p-2.5 text-start transition-transform',
                      selected ? 'scale-[1.02] border-ink bg-gold shadow-hard-sm' : 'border-ink/30 bg-paper',
                    )}
                  >
                    <span className="text-2xl" aria-hidden>
                      {scene.emoji}
                    </span>
                    <span className="font-display text-lg leading-tight">{t.scenes[key].label}</span>
                    <span className="text-sm leading-tight text-ink-soft">{t.scenes[key].blurb}</span>
                  </button>
                );
              })}
            </div>
          </Panel>
        )}
        {/* Without an animation to pick, the video and music stack beside the details instead of below them. */}
        <div className={animated ? 'contents' : 'flex flex-col gap-4'}>
          <VideoSection game={game} draft={draft} setDraft={setDraft} />
          <MusicSection game={game} type={draft.type} />
        </div>
      </div>
      <LineupSection game={game} />
      <MaterialsSection game={game} />
      <TranslationsSection game={game} />

      <ErrorNote error={update.error ?? remove.error} />
      {confirmingDelete ? (
        <div className="grid grid-cols-2 gap-2.5 self-start">
          <Button variant="plain" onClick={() => setConfirmingDelete(false)}>
            {t.editor.keep}
          </Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ params: { id: game.id } }, { onSuccess: () => navigate('/host/games') })}
          >
            {t.editor.confirmDelete}
          </Button>
        </div>
      ) : (
        <Button variant="plain" className="self-start" onClick={() => setConfirmingDelete(true)}>
          <Trash2 className="size-5" strokeWidth={2.75} />
          {t.editor.deleteGame}
        </Button>
      )}

      <FloatingSave
        dirty={dirty}
        form="game-form"
        label={t.editor.saveChanges}
        pending={update.isPending}
        disabled={!draft.name.trim() || !durationOk || !linkOk || wordsBad || decoysBad}
      />
    </div>
  );
}

export function GameEditorPage() {
  const t = useT();
  const { id } = useParams();
  const games = useGames().data;
  if (!games) return <Loading />;
  const game = games.find((g) => g.id === (id as GameId));
  if (!game) {
    return (
      <Empty emoji="🫥" title={t.editor.notFound}>
        <Link to="/host/games" className="font-semibold underline">
          {t.editor.backToGames}
        </Link>
      </Empty>
    );
  }
  return <GameEditor key={game.id} game={game} />;
}
