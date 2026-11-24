import {
  CHECKPOINT_RANKING_INFO,
  CHECKPOINT_RANKINGS,
  GAME_TYPE_INFO,
  GAME_TYPES,
  gameSong,
  isElimination,
  PLAY_MODES,
  PLAY_MODE_INFO,
  defaultPlayMode,
  type PlayMode,
  WORD_MAX,
  WORD_POOL_MAX,
  SCENES,
  SCENE_KEYS,
  parseVideoLink,
  videoLinkUrl,
  type CheckpointRanking,
  type Game,
  type GameType,
  type GameId,
  type LiveClock,
  type SceneKey,
} from '@playgiving/shared';
import { ChevronLeft, Clapperboard, Music, Save, Trash2, Users, Volume2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { lineup, useApi, useGames, useShow } from '../../api/queries.ts';
import { SAMPLE_CAST } from '../../stage/cast.ts';
import { Scene } from '../../stage/Scene.tsx';
import { GameVideoPlayer, instructionScale } from '../../stage/views/Overview.tsx';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ChoiceField, ErrorNote, Field, Segmented, TextArea, TextInput } from '../../ui/fields.tsx';
import { EmojiField } from '../../ui/EmojiField.tsx';
import { FileDrop } from '../../ui/FileDrop.tsx';
import { SongPicker, SongPreview } from '../../ui/SongPicker.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { LineupPicker, lineupSummary } from './Lineup.tsx';
import { RoundRobinExplainer } from './RoundRobinExplainer.tsx';

/** Quick picks for a game's badge; the picker has the rest. */
const BADGE_IDEAS = ['🏆', '🥇', '🎯', '🏁', '🎈', '🥧'] as const;

type Draft = {
  name: string;
  emoji: string;
  tagline: string;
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

const MIN_SECONDS = 5;
const MAX_SECONDS = 3600;
const PREVIEW = { countdownMs: 2000, runMs: 8000, cheerMs: 2500 };

function toDraft(game: Game): Draft {
  return {
    name: game.name,
    emoji: game.emoji,
    tagline: game.tagline,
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
  const text = instructions.trim() || 'The host will explain this one!';
  return (
    <div className="overflow-hidden rounded-2xl border-[3px] border-ink bg-ink p-1.5">
      {/* The padding lives on the inner box: an element's own cq units ignore its own container. */}
      <div className="@container-[size] aspect-video overflow-hidden rounded-xl backdrop-sky">
        <div className="flex size-full flex-col gap-[2.5cqmin] p-[4cqmin]">
          <p className="shrink-0 truncate text-center font-display leading-none text-gold ink-outline" style={{ fontSize: '11cqmin' }}>
            {name || 'Game name'}
          </p>
          <div className="min-h-0 flex-1 overflow-hidden rounded-[3.5cqmin] border-[0.55cqmin] border-ink bg-cream px-[4cqmin] py-[3cqmin]">
            <p className="font-display leading-none text-pumpkin-deep" style={{ fontSize: '3.4cqmin' }}>
              How to play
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
    <Panel className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl">
        <Clapperboard className="size-6" strokeWidth={2.75} />
        Explainer video
      </h2>
      {game.video && (
        <>
          <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />
          <InstagramStatus video={game.video} retry={() => update.mutate({ params, body: { videoUrl: link } })} busy={update.isPending} />
          <Button variant="plain" size="sm" disabled={removeFile.isPending || update.isPending} onClick={removeVideo}>
            <Trash2 className="size-4" strokeWidth={2.75} />
            Remove video
          </Button>
        </>
      )}
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'link', label: 'YouTube or Instagram' },
          { value: 'file', label: 'Upload a file' },
        ]}
      />
      {mode === 'link' ? (
        <Field
          label="Video link"
          hint={
            linkBad ? (
              <span className="font-semibold text-cranberry">That doesn't look like a YouTube or Instagram video link.</span>
            ) : instagram ? (
              'Save, and the server downloads the Instagram video so the remote can play, pause, and skip it. It plays as an Instagram post until then.'
            ) : (
              'Paste a YouTube link or an Instagram post or reel, then save. It replaces an uploaded file.'
            )
          }
        >
          <TextInput
            value={draft.videoUrl}
            onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
            placeholder="https://youtu.be/… or https://www.instagram.com/reel/…"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </Field>
      ) : (
        <FileDrop
          kind="video"
          label="Upload a video"
          hint="MP4, WebM or MOV. Uploads right away."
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
  const note = 'rounded-2xl border-2 px-3 py-2 text-sm font-semibold';
  if (video.kind === 'file' && video.source) {
    return <p className={cn(note, 'border-ink/30 bg-paper text-ink-soft')}>Downloaded from Instagram, so the remote can play, pause, and skip it.</p>;
  }
  if (video.kind !== 'instagram') return null;
  if (video.download.status === 'downloading') {
    return <p className={cn(note, 'animate-pulse border-ink/30 bg-paper text-ink-soft')}>Downloading the video so the remote can control it. This usually takes a few seconds.</p>;
  }
  return (
    <div className={cn(note, 'flex flex-col gap-2 border-cranberry bg-paper text-ink')}>
      <span>Couldn't download it, so it plays as an Instagram post and the remote can't pause it. {video.download.error}</span>
      <Button variant="plain" size="sm" className="self-start" disabled={busy} onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

/**
 * The game's song: its own (an upload or a YouTube link), else the default from Settings, or none
 * at all when the host turns music off for this game.
 */
function MusicSection({ game, type }: { game: Game; type: GameType }) {
  const show = useShow();
  const update = useApi('updateGame');
  const upload = useApi('uploadGameMusic');
  const link = useApi('setGameMusicLink');
  const remove = useApi('deleteGameMusic');
  const params = { id: game.id };
  const fallback = show?.settings.defaultMusic ?? null;
  const song = show ? gameSong(game, show.settings) : game.music;
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl">
        <Music className="size-6" strokeWidth={2.75} />
        Game song
      </h2>
      <Segmented
        value={game.noMusic ? 'off' : 'on'}
        onChange={(value) => update.mutate({ params, body: { noMusic: value === 'off' } })}
        options={[
          { value: 'on', label: '🎵 Music' },
          { value: 'off', label: '🔇 No music' },
        ]}
      />
      {type === 'hotpotato' && !song ? (
        <p className="font-semibold text-cranberry">
          {game.noMusic ? 'Hot potato needs music: switch this back to 🎵 Music.' : 'Hot potato needs a song: give it one here, or set a default song in Settings.'}
        </p>
      ) : game.noMusic ? (
        <p className="text-ink-soft">This game plays no music, not even the default song.</p>
      ) : (
        <p className="text-ink-soft">{type === 'hotpotato' ? 'Plays on the TV and stops at random; it starts over if it ends first.' : 'Loops on the TV while the game runs.'}</p>
      )}
      {!game.noMusic && (
        <>
          {!game.music && (
            <div className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2">
              <p className="font-semibold">{fallback ? 'Playing the default song from Settings:' : 'No song yet, and no default song in Settings.'}</p>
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
            removeLabel={fallback ? 'Remove, and use the default song' : 'Remove song'}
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
  const play = (url: string) => void new Audio(url).play().catch(() => {});
  const all = [...game.words, ...game.decoys];
  const ready = all.filter((word) => game.speech[word]).length;
  const group = (label: string, words: string[]) =>
    words.length > 0 && (
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-full pl-1 text-sm font-semibold text-ink-soft">{label}</span>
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
      <span className="pl-1 font-display text-lg leading-none">Read out loud on the TV</span>
      {group('Actions', game.words)}
      {group('Throw-off words', game.decoys)}
      <p className="pl-1 text-sm text-ink-soft">
        {ready === all.length ? 'Tap one to hear it.' : `Making the voice for ${all.length - ready} more… They read in the TV's own voice until then.`}
      </p>
    </div>
  );
}

function LineupSection({ game }: { game: Game }) {
  const show = useShow();
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl">
        <Users className="size-6" strokeWidth={2.75} />
        Who plays
        <span className="ml-auto font-sans text-base font-semibold text-ink-soft">{lineupSummary(game)}</span>
      </h2>
      {show ? <LineupPicker key={JSON.stringify(game.participants)} game={game} show={show} /> : <Loading />}
    </Panel>
  );
}

function GameEditor({ game }: { game: Game }) {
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
  const tooLong = (list: string[]) => list.length > WORD_POOL_MAX || list.some((word) => word.length > WORD_MAX);
  const wordsBad = tooLong(words);
  const decoysBad = tooLong(decoys);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft({ ...draft, [key]: value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const linkChanged = draft.videoUrl.trim() !== saved.videoUrl;
    update.mutate(
      {
        params: { id: game.id },
        body: {
          name: draft.name,
          emoji: draft.emoji,
          tagline: draft.tagline,
          instructions: draft.instructions,
          type: draft.type,
          playMode: draft.playMode,
          durationSec,
          ranking: draft.ranking,
          words,
          decoys,
          scene: draft.scene,
          // Only sent when edited: a link replaces an uploaded file on the server.
          ...(linkChanged ? { videoUrl: draft.videoUrl.trim() || null } : {}),
        },
      },
      { onSuccess: (fresh) => setDraft(toDraft(fresh)) },
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20">
      <Link to="/admin/games" className="inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline">
        <ChevronLeft className="size-6" strokeWidth={3.5} />
        All games
      </Link>

      <form id="game-form" onSubmit={submit} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Panel className="flex flex-col gap-4">
          <Field label="Name">
            <TextInput value={draft.name} onChange={(e) => set('name', e.target.value)} maxLength={40} />
          </Field>
          <EmojiField
            label="Badge"
            hint="Shows with the game everywhere, and on the leaderboard for each team that wins it."
            value={draft.emoji}
            ideas={BADGE_IDEAS}
            onChange={(emoji) => set('emoji', emoji)}
          />
          <Field label="Tagline" hint="One line under the title.">
            <TextInput value={draft.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={120} placeholder="Fastest fingers win" />
          </Field>
          <Field label="Instructions" hint="Short lines read best from the couch.">
            <TextArea value={draft.instructions} onChange={(e) => set('instructions', e.target.value)} maxLength={4000} rows={6} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="pl-1 font-display text-lg leading-none">On the TV</span>
            <TvPreview name={draft.name} instructions={draft.instructions} />
          </div>
          <ChoiceField label="Game type" hint={GAME_TYPE_INFO[draft.type].summary}>
            {/* A grid, not one row: four types do not fit side by side on a phone. */}
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Game type">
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
                      'flex min-h-14 items-center gap-2 rounded-2xl border-[3px] px-3 text-left font-display text-lg leading-tight',
                      selected ? 'border-ink bg-pumpkin shadow-hard-sm' : 'border-ink/30 bg-paper text-ink-soft',
                    )}
                  >
                    <span className="text-2xl" aria-hidden>
                      {GAME_TYPE_INFO[type].emoji}
                    </span>
                    {GAME_TYPE_INFO[type].label}
                  </button>
                );
              })}
            </div>
          </ChoiceField>
          {draft.type !== 'roundrobin' && !isElimination(draft.type) && (
            <ChoiceField label="Teams play" hint={PLAY_MODE_INFO[draft.playMode].summary}>
              <Segmented
                value={draft.playMode}
                onChange={(playMode) => set('playMode', playMode)}
                options={PLAY_MODES.map((mode) => ({ value: mode, label: PLAY_MODE_INFO[mode].label }))}
              />
            </ChoiceField>
          )}
          {/* Random action has no clock: the host shows actions until one team is left. */}
          {draft.type !== 'randomaction' && (
            <div className="flex flex-col gap-1.5">
              <span className="pl-1 font-display text-lg leading-none">{GAME_TYPE_INFO[draft.type].timeLabel}</span>
              <div className="flex items-start gap-3">
                <NumberField label="Minutes" value={draft.minutes} max={60} onChange={(v) => set('minutes', v)} />
                <NumberField label="Seconds" value={draft.seconds} max={59} onChange={(v) => set('seconds', v)} />
              </div>
            </div>
          )}
          {!durationOk && <p className="font-semibold text-cranberry">A game runs between 5 seconds and 60 minutes.</p>}
          {(draft.type === 'guess' || draft.type === 'randomaction') && (
            <Field
              label={draft.type === 'guess' ? 'Words and phrases' : 'Actions'}
              hint={
                wordsBad ? (
                  <span className="font-semibold text-cranberry">
                    Keep each line under {WORD_MAX} characters and the list under {WORD_POOL_MAX} lines.
                  </span>
                ) : draft.type === 'guess' ? (
                  `${words.length} in the pool. One per line; each is drawn once per game, and you can re-draw during a turn.`
                ) : (
                  `${words.length} action${words.length === 1 ? '' : 's'}. One per line; each Show action picks one at random, and the same one can come up again.`
                )
              }
            >
              <TextArea
                value={draft.words}
                onChange={(e) => set('words', e.target.value)}
                rows={6}
                placeholder={draft.type === 'guess' ? 'Turkey trot\nPumpkin pie\nAwkward family photo' : 'Turkey\nGravy\nPumpkin pie'}
              />
            </Field>
          )}
          {draft.type === 'randomaction' && (
            <Field
              label="Throw-off words (optional)"
              hint={
                decoysBad ? (
                  <span className="font-semibold text-cranberry">
                    Keep each line under {WORD_MAX} characters and the list under {WORD_POOL_MAX} lines.
                  </span>
                ) : (
                  `${decoys.length} throw-off word${decoys.length === 1 ? '' : 's'}. Never picked by Show an action: tap Throw-off word on the remote to call one and catch anyone who moves.`
                )
              }
            >
              <TextArea value={draft.decoys} onChange={(e) => set('decoys', e.target.value)} rows={3} placeholder={'Monkey\nNavy\nTurnip'} />
            </Field>
          )}
          {draft.type === 'randomaction' && game.type === 'randomaction' && game.words.length + game.decoys.length > 0 && <ActionVoices game={game} />}
          {draft.type === 'roundrobin' && (
            <div className="flex flex-col gap-1.5">
              <span className="pl-1 font-display text-lg leading-none">How it runs</span>
              <RoundRobinExplainer teams={show ? lineup(show, game).map((r) => r.team) : []} durationSec={durationOk ? durationSec : game.durationSec} />
            </div>
          )}
          {draft.type !== 'roundrobin' && !isElimination(draft.type) && (
            <ChoiceField label="Places" hint={`${CHECKPOINT_RANKING_INFO[draft.ranking].summary} You can still change the places before saving the results.`}>
              <Segmented
                value={draft.ranking}
                onChange={(ranking) => set('ranking', ranking)}
                options={CHECKPOINT_RANKINGS.map((ranking) => ({ value: ranking, label: CHECKPOINT_RANKING_INFO[ranking].label }))}
              />
            </ChoiceField>
          )}
        </Panel>

        <Panel className="flex flex-col gap-3">
          <h2 className="text-2xl">Animation</h2>
          <div className="relative aspect-video overflow-hidden rounded-2xl border-[3px] border-ink backdrop-sky">
            <Scene scene={draft.scene} cast={SAMPLE_CAST} getClock={previewClock} className="absolute inset-0" />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Animation style">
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
                    'flex min-h-20 flex-col items-start gap-0.5 rounded-2xl border-[3px] p-2.5 text-left transition-transform',
                    selected ? 'scale-[1.02] border-ink bg-gold shadow-hard-sm' : 'border-ink/30 bg-paper',
                  )}
                >
                  <span className="text-2xl" aria-hidden>
                    {scene.emoji}
                  </span>
                  <span className="font-display text-lg leading-tight">{scene.label}</span>
                  <span className="text-sm leading-tight text-ink-soft">{scene.blurb}</span>
                </button>
              );
            })}
          </div>
        </Panel>
      </form>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <VideoSection game={game} draft={draft} setDraft={setDraft} />
        <MusicSection game={game} type={draft.type} />
      </div>
      <LineupSection game={game} />

      <ErrorNote error={update.error ?? remove.error} />
      {confirmingDelete ? (
        <div className="grid grid-cols-2 gap-2.5 self-start">
          <Button variant="plain" onClick={() => setConfirmingDelete(false)}>
            Keep
          </Button>
          <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate({ params: { id: game.id } }, { onSuccess: () => navigate('/admin/games') })}>
            Yes, delete
          </Button>
        </div>
      ) : (
        <Button variant="plain" className="self-start" onClick={() => setConfirmingDelete(true)}>
          <Trash2 className="size-5" strokeWidth={2.75} />
          Delete game
        </Button>
      )}

      <AnimatePresence>
        {dirty && (
          <motion.div
            className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          >
            <Button
              type="submit"
              form="game-form"
              variant="go"
              size="lg"
              className="pointer-events-auto"
              disabled={update.isPending || !draft.name.trim() || !durationOk || !linkOk || wordsBad || decoysBad}
            >
              <Save className="size-6" strokeWidth={2.75} />
              {update.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function GameEditorPage() {
  const { id } = useParams();
  const games = useGames().data;
  if (!games) return <Loading />;
  const game = games.find((g) => g.id === (id as GameId));
  if (!game) {
    return (
      <Empty emoji="🫥" title="Game not found">
        <Link to="/admin/games" className="font-semibold underline">
          Back to games
        </Link>
      </Empty>
    );
  }
  return <GameEditor key={game.id} game={game} />;
}
