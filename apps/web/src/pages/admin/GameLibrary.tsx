import {
  GAME_TYPE_INFO,
  GAME_TYPES,
  PLAY_MODE_INFO,
  parseVideoLink,
  routes,
  type Game,
  type GameId,
  type GameTemplate,
  type GameTemplateQuery,
  type GameType,
} from '@playgiving/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, Clapperboard, Eye, Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { call } from '../../api/client.ts';
import { useApi, useGames } from '../../api/queries.ts';
import { formatDuration } from '../../lib/text.ts';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote, TextInput } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { GameFacts, GameVideoPlayer } from '../../stage/views/Overview.tsx';

/** Waits for typing to pause before searching. */
function useSettled<T>(value: T, ms = 250): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn('shrink-0 rounded-full border-[2.5px] border-ink px-3 py-1.5 font-display text-base leading-none', on ? 'bg-pumpkin shadow-hard-sm' : 'bg-paper text-ink-soft')}
    >
      {children}
    </button>
  );
}

/** The template as a room's game would be, so the player and facts the TV and phones use can show it. */
function asGame(template: GameTemplate): Game {
  const link = template.videoUrl ? parseVideoLink(template.videoUrl) : null;
  return {
    ...template,
    id: `template-${template.id}` as GameId,
    speech: {},
    video: !link ? null : link.kind === 'youtube' ? link : { ...link, download: { status: 'downloading' } },
    music: null,
    noMusic: false,
    sortOrder: 0,
    completed: false,
    participants: null,
  };
}

const WORDS_LABEL: Partial<Record<GameType, string>> = { guess: 'Words to guess', randomaction: 'Actions' };

function AddButton({ template, add }: { template: GameTemplate; add: ReturnType<typeof useApi<'createGameFromTemplate'>> }) {
  if (add.data) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Chip className="bg-leaf">
          <Check className="size-4" strokeWidth={3.5} /> Added to this room
        </Chip>
        <Link to={`/admin/games/${add.data.id}`} className="font-display text-lg underline">
          Edit it
        </Link>
      </div>
    );
  }
  return (
    <Button variant="go" block disabled={add.isPending} onClick={() => add.mutate({ body: { templateId: template.id } })}>
      {add.isPending ? 'Adding…' : 'Add to this room'}
    </Button>
  );
}

/** Everything a host gets by adding the game: its facts, video, full rules, and word list. */
function TemplatePreview({ template, add }: { template: GameTemplate; add: ReturnType<typeof useApi<'createGameFromTemplate'>> }) {
  const game = asGame(template);
  const wordsLabel = WORDS_LABEL[template.type];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-gold text-4xl" aria-hidden>
          {template.emoji}
        </span>
        <div className="min-w-0">
          <h3 className="text-3xl leading-tight text-pumpkin-deep">{template.name}</h3>
          {template.tagline && <p className="font-semibold text-ink-soft">{template.tagline}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <GameFacts game={game} />
      </div>
      {game.video && <GameVideoPlayer video={game.video} className="rounded-2xl border-[3px] border-ink" />}
      <section>
        <h4 className="text-xl">How to play</h4>
        <p className="text-lg leading-snug font-semibold whitespace-pre-line">{template.instructions || 'No rules written yet.'}</p>
      </section>
      {wordsLabel && template.words.length > 0 && (
        <section>
          <h4 className="text-xl">
            {wordsLabel} ({template.words.length})
          </h4>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {template.words.map((word) => (
              <li key={word}>
                <Chip>{word}</Chip>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap gap-1.5 text-sm text-ink-soft">
        {template.tags.map((tag) => (
          <span key={tag}>#{tag}</span>
        ))}
      </div>
      <ErrorNote error={add.error} />
      <AddButton template={template} add={add} />
    </div>
  );
}

function TemplateCard({ template, inRoom }: { template: GameTemplate; inRoom: boolean }) {
  const add = useApi('createGameFromTemplate');
  const [previewing, setPreviewing] = useState(false);
  const type = GAME_TYPE_INFO[template.type];
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-gold text-3xl" aria-hidden>
          {template.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl leading-tight">{template.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Chip className="px-2 py-0.5">
              {type.emoji} {type.label}
            </Chip>
            {template.playMode === 'turns' && <Chip className="px-2 py-0.5">{PLAY_MODE_INFO.turns.label}</Chip>}
            {template.type !== 'randomaction' && <Chip className="px-2 py-0.5">{formatDuration(template.durationSec)}</Chip>}
            {template.videoUrl && <Clapperboard className="size-5" aria-label="Has a video" />}
            {inRoom && <Chip className="bg-sky px-2 py-0.5">In this room</Chip>}
          </div>
        </div>
      </div>
      <button type="button" onClick={() => setPreviewing(true)} className="text-left" aria-label={`Preview ${template.name}`}>
        <p className="line-clamp-3 whitespace-pre-line text-ink-soft">{template.instructions}</p>
      </button>
      <div className="flex flex-wrap gap-1.5 text-sm text-ink-soft">
        {template.tags.map((tag) => (
          <span key={tag}>#{tag}</span>
        ))}
      </div>
      {add.error && !previewing && <ErrorNote error={add.error} />}
      <div className="grid grid-cols-[auto_1fr] items-center gap-2">
        <Button variant="plain" onClick={() => setPreviewing(true)}>
          <Eye className="size-5" strokeWidth={2.75} />
          Preview
        </Button>
        <AddButton template={template} add={add} />
      </div>
      <Sheet open={previewing} onClose={() => setPreviewing(false)} title={template.name}>
        <TemplatePreview template={template} add={add} />
      </Sheet>
    </Panel>
  );
}

/** Ready-made games, the same for every room. Adding one copies it in, and the copy is the room's to change. */
export function GameLibraryPage() {
  const [text, setText] = useState('');
  const [type, setType] = useState<GameType | undefined>();
  const [tag, setTag] = useState<string | undefined>();
  const q = useSettled(text.trim());
  const query: GameTemplateQuery = { q: q || undefined, type, tag };
  const library = useQuery({
    queryKey: ['gameTemplates', query],
    queryFn: () => call(routes.listGameTemplates, { query }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
  const roomNames = new Set((useGames().data ?? []).map((game) => game.name.toLowerCase()));
  const filtered = Boolean(q || type || tag);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-20">
      <Link to="/admin/games" className="inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline">
        <ChevronLeft className="size-6" strokeWidth={3.5} />
        All games
      </Link>
      <div>
        <SectionTitle className="text-4xl">Game library</SectionTitle>
        <p className="ink-outline font-display text-lg text-cream">Ready-made games. Adding one copies it into this room, where you can change anything.</p>
      </div>

      <Panel className="flex flex-col gap-3">
        <label className="relative">
          <span className="sr-only">Search the library</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-soft" />
          <TextInput value={text} onChange={(e) => setText(e.target.value)} placeholder="Search: cups, dance, guessing…" className="pl-11" maxLength={80} />
        </label>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <FilterChip on={!type} onClick={() => setType(undefined)}>
            All types
          </FilterChip>
          {GAME_TYPES.map((key) => (
            <FilterChip key={key} on={type === key} onClick={() => setType(type === key ? undefined : key)}>
              {GAME_TYPE_INFO[key].emoji} {GAME_TYPE_INFO[key].label}
            </FilterChip>
          ))}
        </div>
        {library.data && (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {library.data.tags.map((name) => (
              <FilterChip key={name} on={tag === name} onClick={() => setTag(tag === name ? undefined : name)}>
                #{name}
              </FilterChip>
            ))}
          </div>
        )}
      </Panel>

      <ErrorNote error={library.error} />
      {!library.data ? (
        <Loading label="Opening the library…" />
      ) : library.data.templates.length === 0 ? (
        <Empty emoji="🔎" title="No games match">
          <Button
            variant="plain"
            size="sm"
            onClick={() => {
              setText('');
              setType(undefined);
              setTag(undefined);
            }}
          >
            Clear the search
          </Button>
        </Empty>
      ) : (
        <>
          <p className="ink-outline font-display text-lg text-cream">
            {library.data.templates.length === 1 ? '1 game' : `${library.data.templates.length} games`}
            {filtered && (library.data.templates.length === 1 ? ' matches' : ' match')}
          </p>
          <ul className="flex flex-col gap-3">
            {library.data.templates.map((template) => (
              <li key={template.id}>
                <TemplateCard template={template} inRoom={roomNames.has(template.name.toLowerCase())} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
