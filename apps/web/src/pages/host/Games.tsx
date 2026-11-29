import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MAX_GAMES, gameSongSource, materialsStatus, type Game, type Settings } from '@playgiving/shared';
import {
  BookOpen,
  Check,
  ChevronRight,
  Clapperboard,
  Dices,
  GripVertical,
  Music,
  Package,
  PackageCheck,
  Plus,
  TriangleAlert,
  Users,
  VolumeX,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { entityQueries, queryClient, useApi, useGames, useSettings, useShow } from '../../api/queries.ts';
import { Interpolate, useT } from '../../i18n/index.ts';
import { matchesQuery } from '../../lib/search.ts';
import { SearchField } from '../../ui/SearchField.tsx';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { Chip, SectionTitle } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { PlayerSummary } from './PlayerSummary.tsx';

/** A row's facts are small on a phone, so a game's name and every fact fit beside its badge. */
const ROW_CHIP = 'gap-1 px-1.5 py-0 text-xs sm:gap-1.5 sm:px-2 sm:py-0.5 sm:text-sm';

/** Each kind of song a game can have, at a glance: its own, the default, none on purpose, or none because there is no default. */
const SONG_LOOK = {
  own: { className: 'bg-gold', Icon: Music },
  default: { className: 'bg-sky', Icon: Music },
  off: { className: 'bg-paper text-ink-soft', Icon: VolumeX },
  missing: { className: 'border-dashed bg-paper text-ink-soft', Icon: Music },
  needed: { className: 'bg-cranberry text-white', Icon: TriangleAlert },
} as const;

function SongChip({ game, settings }: { game: Game; settings: Settings }) {
  const t = useT();
  const source = gameSongSource(game, settings);
  // Hot potato can't start in silence, so a missing song there is a problem, not a choice.
  const kind = source === 'missing' && game.type === 'hotpotato' ? 'needed' : source;
  const { className, Icon } = SONG_LOOK[kind];
  const { label, hint } = t.adminGames.song[kind];
  return (
    <Chip className={cn(ROW_CHIP, className)} title={hint}>
      <Icon className="size-3 sm:size-3.5" strokeWidth={3} aria-hidden />
      {label}
    </Chip>
  );
}

/** A game still to play whose materials aren't all checked off: what the warning at the top counts. */
const missingMaterials = (game: Game) => {
  const status = materialsStatus(game.materials);
  return !game.completed && status !== null && status.ready < status.total;
};

/**
 * Whether the game's materials are ready: red while some are missing, so it stands out, played or not (a room is often
 * set up again for the next party). Nothing for a game that needs none.
 */
function MaterialsChip({ game }: { game: Game }) {
  const t = useT();
  const status = materialsStatus(game.materials);
  if (!status) return null;
  const done = status.ready === status.total;
  const Icon = done ? PackageCheck : Package;
  return (
    <Chip className={cn(ROW_CHIP, done ? 'bg-leaf' : 'bg-cranberry text-white')}>
      <Icon className="size-3 sm:size-3.5" strokeWidth={3} aria-hidden />
      {done ? t.adminGames.materialsReady : t.adminGames.materialsCount(status.ready, status.total)}
    </Chip>
  );
}

/** `sortable` is off while the list is filtered: a game dragged among some of the games has no clear place among all. */
function GameRow({ game, number, played, sortable }: { game: Game; number: number; played: boolean; sortable: boolean }) {
  const t = useT();
  const settings = useSettings().data;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: game.id, disabled: !sortable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-stretch overflow-hidden rounded-[1.5rem] border-[3px] border-ink bg-cream',
        isDragging ? 'relative z-10 shadow-hard-lg' : 'shadow-hard',
      )}
    >
      {/* The game's place in the order sits on the handle that changes it. */}
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={t.adminGames.reorder(game.name)}
        className={cn(
          'flex w-10 shrink-0 flex-col items-center justify-center gap-0.5 border-e-[3px] border-ink bg-oat sm:w-12 sm:gap-1',
          sortable ? 'cursor-grab touch-none' : 'cursor-default',
        )}
        {...attributes}
        {...listeners}
      >
        <span className="font-display text-lg leading-none text-ink-soft sm:text-xl">{number}</span>
        <GripVertical className={cn('size-5 sm:size-6', !sortable && 'opacity-20')} strokeWidth={2.75} />
      </button>
      <Link to={`/host/games/${game.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-gold text-2xl sm:size-14 sm:rounded-2xl sm:border-[3px] sm:text-3xl"
          aria-hidden
        >
          {game.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg leading-tight sm:text-2xl">{game.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1 sm:gap-1.5">
            {game.type !== 'randomaction' && <Chip className={ROW_CHIP}>{t.common.duration(game.durationSec)}</Chip>}
            <Clapperboard
              className={cn('size-4 sm:size-5', !game.video && 'opacity-20')}
              aria-label={game.video ? t.adminGames.hasVideo : t.adminGames.noVideo}
            />
            {settings && <SongChip game={game} settings={settings} />}
            {game.playersPerTeam !== null && (
              <Chip className={ROW_CHIP}>
                <Users className="size-3 sm:size-3.5" strokeWidth={3} aria-hidden />
                {game.playersPerTeam === 'all' ? t.adminGames.wholeTeam : t.adminGames.perTeam(game.playersPerTeam)}
              </Chip>
            )}
            <MaterialsChip game={game} />
            {played && (
              <Chip className={cn(ROW_CHIP, 'bg-leaf')}>
                <Check className="size-3 sm:size-3.5" strokeWidth={3.5} />
                {t.adminGames.played}
              </Chip>
            )}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 sm:size-6 rtl:-scale-x-100" strokeWidth={3} />
      </Link>
    </li>
  );
}

function NewGameForm() {
  const t = useT();
  const create = useApi('createGame');
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ body: { name } }, { onSuccess: (game) => navigate(`/host/games/${game.id}`) });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t.adminGames.gameName} hint={t.adminGames.gameNameHint}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder={t.adminGames.gameNamePlaceholder} maxLength={40} autoFocus />
      </Field>
      <ErrorNote error={create.error} />
      <Button type="submit" variant="go" size="lg" block disabled={create.isPending || !name.trim()}>
        {t.adminGames.createGame}
      </Button>
    </form>
  );
}

export function AdminGamesPage() {
  const t = useT();
  const gamesData = useGames().data;
  const reorder = useApi('reorderGames');
  const deal = useApi('dealLineups');
  const [confirmSheet, ask] = useConfirm();
  const [adding, setAdding] = useState(false);
  const [summary, setSummary] = useState(false);
  const show = useShow();
  const [query, setQuery] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (!gamesData) return <Loading />;
  const games = [...gamesData].sort((a, b) => a.sortOrder - b.sortOrder);
  const searching = query.trim() !== '';
  const shown = games.filter((game) => matchesQuery(query, [game.name, t.gameTypes[game.type].label]));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const moved = arrayMove(
      games,
      games.findIndex((g) => g.id === active.id),
      games.findIndex((g) => g.id === over.id),
    );
    queryClient.setQueryData(
      entityQueries.games.queryKey,
      moved.map((game, sortOrder) => ({ ...game, sortOrder })),
    );
    reorder.mutate({ body: { ids: moved.map((g) => g.id) } });
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <SectionTitle className="text-3xl sm:text-4xl">{t.adminGames.title}</SectionTitle>
        {/* Two by two on a phone, small, so the four fit in two rows; one row on a wider screen. */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button size="sm" variant="plain" disabled={!show || games.length === 0} onClick={() => setSummary(true)}>
            <Users className="size-5" strokeWidth={2.75} />
            {t.adminGames.summary.button}
          </Button>
          <Button
            size="sm"
            variant="sky"
            disabled={deal.isPending || !games.some((game) => !game.completed && game.playersPerTeam !== null)}
            onClick={() =>
              ask({
                title: t.adminGames.deal.title,
                body: t.adminGames.deal.body,
                confirm: t.adminGames.deal.confirm,
                onConfirm: () => deal.mutate(),
              })
            }
          >
            <Dices className="size-5" strokeWidth={2.75} />
            {t.adminGames.deal.button}
          </Button>
          <LinkButton
            to="/host/games/library"
            size="sm"
            variant="gold"
            aria-disabled={games.length >= MAX_GAMES || undefined}
            className={games.length >= MAX_GAMES ? 'pointer-events-none opacity-50' : undefined}
          >
            <BookOpen className="size-5" strokeWidth={2.75} />
            {t.adminGames.library}
          </LinkButton>
          <Button size="sm" onClick={() => setAdding(true)} disabled={games.length >= MAX_GAMES}>
            <Plus className="size-5" strokeWidth={3} />
            {t.adminGames.addGame}
          </Button>
        </div>
      </div>
      {games.length >= MAX_GAMES && <p className="ps-1 text-sm font-semibold text-cream ink-outline-thin">{t.adminGames.gamesFull(MAX_GAMES)}</p>}
      {games.some(missingMaterials) && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-2xl border-[3px] border-ink bg-cranberry px-3 py-2.5 font-semibold leading-snug text-white shadow-hard-sm"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={2.75} aria-hidden />
          {t.adminGames.materialsWarning(games.filter(missingMaterials).length)}
        </p>
      )}
      <ErrorNote error={reorder.error ?? deal.error} />
      {deal.isSuccess && <p className="ps-1 text-sm font-semibold text-cream ink-outline-thin">{t.adminGames.deal.done}</p>}
      {confirmSheet}
      {games.length === 0 && (
        <Empty emoji="🎲" title={t.adminGames.emptyTitle}>
          <Interpolate
            text={t.adminGames.emptyBody}
            values={{
              library: (
                <Link to="/host/games/library" className="underline">
                  {t.adminGames.emptyLibraryLink}
                </Link>
              ),
            }}
          />
        </Empty>
      )}
      {games.length > 0 && (
        <SearchField value={query} onChange={setQuery} label={t.adminGames.listSearchLabel} placeholder={t.adminGames.listSearchPlaceholder} />
      )}
      {searching && (
        <p className="ps-1 text-sm font-semibold text-cream ink-outline-thin">{shown.length === 0 ? t.adminGames.listNoMatch : t.adminGames.reorderOff}</p>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={shown.map((g) => g.id)} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-2.5 sm:gap-3">
            {shown.map((game) => (
              <GameRow key={game.id} game={game} number={games.indexOf(game) + 1} played={game.completed} sortable={!searching} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <Sheet open={summary} onClose={() => setSummary(false)} title={t.adminGames.summary.title}>
        {show && <PlayerSummary show={show} />}
      </Sheet>
      <Sheet open={adding} onClose={() => setAdding(false)} title={t.adminGames.newGameTitle}>
        <NewGameForm />
      </Sheet>
    </div>
  );
}
