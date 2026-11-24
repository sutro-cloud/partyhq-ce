import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { gameSong, type Game } from '@playgiving/shared';
import { BookOpen, Check, ChevronRight, Clapperboard, GripVertical, Music, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { entityQueries, queryClient, useApi, useGames, useSettings } from '../../api/queries.ts';
import { formatDuration } from '../../lib/text.ts';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Chip, SectionTitle } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

function GameRow({ game, number, played }: { game: Game; number: number; played: boolean }) {
  const settings = useSettings().data;
  const song = settings ? gameSong(game, settings) : game.music;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: game.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex items-stretch overflow-hidden rounded-[1.5rem] border-[3px] border-ink bg-cream', isDragging ? 'relative z-10 shadow-hard-lg' : 'shadow-hard')}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Reorder ${game.name}`}
        className="flex w-12 shrink-0 cursor-grab touch-none items-center justify-center border-r-[3px] border-ink bg-oat"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-6" strokeWidth={2.75} />
      </button>
      <Link to={`/admin/games/${game.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-3">
        <span className="w-6 text-center font-display text-xl text-ink-soft">{number}</span>
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-gold text-3xl" aria-hidden>
          {game.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-2xl leading-tight">{game.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            {game.type !== 'randomaction' && <Chip className="px-2 py-0.5">{formatDuration(game.durationSec)}</Chip>}
            <Clapperboard className={cn('size-5', !game.video && 'opacity-20')} aria-label={game.video ? 'Has a video' : 'No video'} />
            <Music className={cn('size-5', !song && 'opacity-20')} aria-label={song ? 'Has music' : 'No music'} />
            {played && (
              <Chip className="bg-leaf px-2 py-0.5">
                <Check className="size-3.5" strokeWidth={3.5} />
                Played
              </Chip>
            )}
          </span>
        </span>
        <ChevronRight className="size-6 shrink-0" strokeWidth={3} />
      </Link>
    </li>
  );
}

function NewGameForm() {
  const create = useApi('createGame');
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ body: { name } }, { onSuccess: (game) => navigate(`/admin/games/${game.id}`) });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Game name" hint="You'll add the rules, video and music next.">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Stuff the Turkey" maxLength={40} autoFocus />
      </Field>
      <ErrorNote error={create.error} />
      <Button type="submit" variant="go" size="lg" block disabled={create.isPending || !name.trim()}>
        Create game
      </Button>
    </form>
  );
}

export function AdminGamesPage() {
  const gamesData = useGames().data;
  const reorder = useApi('reorderGames');
  const [adding, setAdding] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (!gamesData) return <Loading />;
  const games = [...gamesData].sort((a, b) => a.sortOrder - b.sortOrder);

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
      <div className="flex items-center justify-between gap-3">
        <SectionTitle className="text-4xl">Games</SectionTitle>
        <div className="flex gap-2">
          <LinkButton to="/admin/games/library" variant="gold">
            <BookOpen className="size-5" strokeWidth={2.75} />
            Library
          </LinkButton>
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-5" strokeWidth={3} />
            Game
          </Button>
        </div>
      </div>
      <ErrorNote error={reorder.error} />
      {games.length === 0 && (
        <Empty emoji="🎲" title="No games yet">
          Add your first mini game, or pick ready-made ones from the <Link to="/admin/games/library" className="underline">library</Link>.
        </Empty>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={games.map((g) => g.id)} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-3">
            {games.map((game, i) => (
              <GameRow key={game.id} game={game} number={i + 1} played={game.completed} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <Sheet open={adding} onClose={() => setAdding(false)} title="New game">
        <NewGameForm />
      </Sheet>
    </div>
  );
}
