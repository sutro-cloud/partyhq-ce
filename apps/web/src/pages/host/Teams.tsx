import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { MAX_TEAM_SIZE, TEAM_COLORS, type Player, type PlayerId, type Team, type TeamId } from '@playgiving/shared';
import { ArrowLeftRight, Pencil, Plus, Shuffle, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { entityQueries, queryClient, useApi, usePlayers, useTeams } from '../../api/queries.ts';
import { lighten, textOn } from '../../lib/color.ts';
import { useT } from '../../i18n/index.ts';
import { dealEvenly } from '../../lib/ranking.ts';
import { matchesQuery } from '../../lib/search.ts';
import { SearchField } from '../../ui/SearchField.tsx';
import { Avatar } from '../../ui/Avatar.tsx';
import { Button } from '../../ui/Button.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { cn } from '../../ui/cn.ts';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { SectionTitle } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

const UNASSIGNED = 'unassigned';
const EMOJI_IDEAS = ['🦃', '🥧', '🌽', '🍁', '🎃', '🥔', '🍗', '🥕', '🍎', '🌰', '🧈', '🫐'];

type Assignment = { playerId: PlayerId; teamId: TeamId | null };

/** Moves show up instantly; the server's answer (or the socket) then confirms them. */
function useAssign() {
  const assign = useApi('assignTeams');
  const move = (assignments: Assignment[]) => {
    const target = new Map(assignments.map((a) => [a.playerId, a.teamId]));
    queryClient.setQueryData(entityQueries.players.queryKey, (players) =>
      players?.map((p) => (target.has(p.id) ? { ...p, teamId: target.get(p.id) ?? null } : p)),
    );
    // Refused (a team is full, say): back to how the server has it, and the error says why.
    assign.mutate({ body: { assignments } }, { onError: () => void queryClient.invalidateQueries({ queryKey: entityQueries.players.queryKey }) });
  };
  return { move, error: assign.error, busy: assign.isPending };
}

function TeamForm({ team, taken, onDone }: { team?: Team; taken: string[]; onDone: () => void }) {
  const t = useT();
  const create = useApi('createTeam');
  const update = useApi('updateTeam');
  const remove = useApi('deleteTeam');
  const [name, setName] = useState(team?.name ?? '');
  const [emoji, setEmoji] = useState(team?.emoji ?? EMOJI_IDEAS[taken.length % EMOJI_IDEAS.length]!);
  const [color, setColor] = useState<string>(team?.color ?? TEAM_COLORS.find((c) => !taken.includes(c)) ?? TEAM_COLORS[0]);
  const busy = create.isPending || update.isPending || remove.isPending;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = { name, color, emoji };
    if (team) update.mutate({ params: { id: team.id }, body }, { onSuccess: onDone });
    else create.mutate({ body }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div
        className="flex items-center justify-center gap-2 rounded-2xl border-[3px] border-ink py-4 font-display text-3xl"
        style={{ background: color, color: textOn(color) }}
      >
        <span aria-hidden>{emoji}</span>
        {name || t.teams.nameFallback}
      </div>
      <Field label={t.teams.teamName}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder={t.teams.teamNamePlaceholder} maxLength={40} autoFocus={!team} />
      </Field>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 ps-1 font-display text-lg leading-none">{t.teams.color}</legend>
        <div className="grid grid-cols-4 gap-2.5">
          {TEAM_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={t.teams.colorSwatch(swatch)}
              aria-pressed={swatch === color}
              onClick={() => setColor(swatch)}
              className={cn(
                'h-12 rounded-full border-[3px] border-ink transition-transform',
                swatch === color ? 'scale-105 shadow-hard-sm ring-4 ring-paper' : 'opacity-75',
              )}
              style={{ background: swatch }}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 ps-1 font-display text-lg leading-none">{t.teams.mascot}</legend>
        <div className="grid grid-cols-6 gap-2">
          {EMOJI_IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              aria-pressed={idea === emoji}
              onClick={() => setEmoji(idea)}
              className={cn(
                'flex aspect-square min-h-12 items-center justify-center rounded-2xl border-[3px] text-2xl',
                idea === emoji ? 'border-ink bg-gold shadow-hard-sm' : 'border-ink/25 bg-paper',
              )}
            >
              {idea}
            </button>
          ))}
        </div>
        <TextInput value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label={t.teams.customMascot} maxLength={16} className="mt-1" />
      </fieldset>
      <ErrorNote error={create.error ?? update.error ?? remove.error} />
      <Button type="submit" variant="go" size="lg" block disabled={busy || !name.trim()}>
        {team ? t.teams.saveTeam : t.teams.createTeam}
      </Button>
      {team && (
        <Button variant="plain" disabled={busy} onClick={() => remove.mutate({ params: { id: team.id } }, { onSuccess: onDone })}>
          <Trash2 className="size-5" strokeWidth={2.75} />
          {t.teams.deleteTeam}
        </Button>
      )}
    </form>
  );
}

function PlayerChip({
  player,
  color,
  teams,
  onMove,
  dragging = false,
}: {
  player: Player;
  color?: string;
  teams?: Team[];
  onMove?: (teamId: TeamId | null) => void;
  dragging?: boolean;
}) {
  const t = useT();
  return (
    <div
      className={cn(
        'flex min-h-14 items-center gap-2 rounded-full border-[2.5px] border-ink bg-paper py-0.5 pe-1 ps-1',
        dragging ? 'rotate-3 shadow-hard' : 'shadow-hard-sm',
      )}
    >
      <Avatar player={player} color={color} size="2.75rem" />
      <span className="min-w-0 flex-1 truncate font-display text-lg leading-none">{player.name}</span>
      {teams && onMove && (
        <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-oat">
          <ArrowLeftRight className="size-4" strokeWidth={3} />
          {/* The native picker is the no-drag path: it covers the icon so a tap opens it. */}
          <select
            aria-label={t.teams.moveToTeam(player.name)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            value={player.teamId ?? UNASSIGNED}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => onMove(e.target.value === UNASSIGNED ? null : (e.target.value as TeamId))}
          >
            <option value={UNASSIGNED}>{t.teams.noTeam}</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.emoji} {team.name}
              </option>
            ))}
          </select>
        </span>
      )}
    </div>
  );
}

/** `draggable` is off while the teams are filtered: a player could only be dropped on the teams still showing. */
function DraggablePlayer({
  player,
  color,
  teams,
  onMove,
  draggable,
}: {
  player: Player;
  color?: string;
  teams: Team[];
  onMove: (teamId: TeamId | null) => void;
  draggable: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: player.id, disabled: !draggable });
  return (
    <li ref={setNodeRef} {...attributes} {...listeners} className={cn('touch-manipulation list-none', draggable && 'cursor-grab', isDragging && 'opacity-30')}>
      <PlayerChip player={player} color={color} teams={teams} onMove={onMove} />
    </li>
  );
}

function Column({ id, header, tint, count, children }: { id: string; header: ReactNode; tint: string; count: number; children: ReactNode }) {
  const t = useT();
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      className={cn(
        'flex flex-col overflow-hidden rounded-[1.75rem] border-[3px] border-ink shadow-hard transition-transform',
        isOver && 'scale-[1.02] ring-4 ring-gold',
      )}
      style={{ background: tint }}
    >
      {header}
      <ul className="flex min-h-20 flex-col gap-2 p-2.5">
        {children}
        {count === 0 && (
          <li className="flex min-h-14 list-none items-center justify-center rounded-full border-[2.5px] border-dashed border-ink/40 text-sm font-semibold text-ink-soft">
            {t.teams.dropHere}
          </li>
        )}
      </ul>
    </section>
  );
}

export function TeamsPage() {
  const t = useT();
  const [confirmSheet, ask] = useConfirm();
  const players = usePlayers().data;
  const teamsData = useTeams().data;
  const { move, error } = useAssign();
  const [form, setForm] = useState<{ team?: Team } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short press-and-hold keeps a normal swipe scrolling the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  if (!players || !teamsData) return <Loading />;
  const teams = [...teamsData].sort((a, b) => a.sortOrder - b.sortOrder);
  const unassigned = players.filter((p) => !p.teamId || !teams.some((x) => x.id === p.teamId));
  const dragging = players.find((p) => p.id === draggingId);
  // The search shows and hides whole teams by name; players inside are not searched.
  const searching = query.trim() !== '';
  const shownTeams = teams.filter((team) => matchesQuery(query, [team.name]));
  const showUnassigned = matchesQuery(query, [t.teams.unassigned]);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggingId(null);
    const player = players.find((p) => p.id === active.id);
    if (!player || !over) return;
    const teamId = over.id === UNASSIGNED ? null : (over.id as TeamId);
    if (teamId !== player.teamId) move([{ playerId: player.id, teamId }]);
  };

  // An even deal fits only while every team can stay within the limit.
  const tooFewTeams = players.length > teams.length * MAX_TEAM_SIZE;
  const shuffle = () => move(dealEvenly(players, teams).map(({ player, team }) => ({ playerId: player.id, teamId: team.id })));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle className="text-4xl">{t.teams.title}</SectionTitle>
        <div className="flex gap-2.5">
          <Button
            variant="gold"
            disabled={teams.length === 0 || players.length === 0 || tooFewTeams}
            onClick={() =>
              ask({ title: t.teams.shuffleConfirm.title, body: t.teams.shuffleConfirm.body, confirm: t.teams.shuffleConfirm.confirm, onConfirm: shuffle })
            }
          >
            <Shuffle className="size-5" strokeWidth={2.75} />
            {t.teams.shuffle}
          </Button>
          <Button onClick={() => setForm({})}>
            <Plus className="size-5" strokeWidth={3} />
            {t.teams.addTeam}
          </Button>
        </div>
      </div>
      {teams.length > 0 && tooFewTeams && (
        <p className="ps-1 text-sm font-semibold text-cream ink-outline-thin">
          {t.teams.needMoreTeams(players.length, Math.ceil(players.length / MAX_TEAM_SIZE), MAX_TEAM_SIZE)}
        </p>
      )}
      {teams.length > 0 && <SearchField value={query} onChange={setQuery} label={t.teams.searchLabel} placeholder={t.teams.searchPlaceholder} />}
      {searching && (
        <p className="ps-1 text-sm font-semibold text-cream ink-outline-thin">
          {shownTeams.length === 0 && !showUnassigned ? t.teams.noMatch : t.teams.dragOff}
        </p>
      )}
      <ErrorNote error={error} />
      {confirmSheet}
      {teams.length === 0 && (
        <Empty emoji="🚩" title={t.teams.emptyTitle}>
          {t.teams.emptyBody}
        </Empty>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={({ active }) => setDraggingId(String(active.id))}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDraggingId(null)}
      >
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {showUnassigned && (
            <Column
              id={UNASSIGNED}
              tint="#fff5e1"
              count={unassigned.length}
              header={
                <header className="flex min-h-14 items-center gap-2 border-b-[3px] border-ink bg-oat px-4 font-display text-xl">
                  <span className="flex-1">{t.teams.unassigned}</span>
                  <span className="tabular-nums">{unassigned.length}</span>
                </header>
              }
            >
              {unassigned.map((player) => (
                <DraggablePlayer
                  key={player.id}
                  player={player}
                  teams={teams}
                  draggable={!searching}
                  onMove={(teamId) => move([{ playerId: player.id, teamId }])}
                />
              ))}
            </Column>
          )}
          {shownTeams.map((team) => {
            const members = players.filter((p) => p.teamId === team.id);
            return (
              <Column
                key={team.id}
                id={team.id}
                tint={lighten(team.color, 0.72)}
                count={members.length}
                header={
                  <header
                    className="flex min-h-14 items-center gap-2 border-b-[3px] border-ink py-1 pe-1.5 ps-4 font-display text-xl"
                    style={{ background: team.color, color: textOn(team.color) }}
                  >
                    <span aria-hidden>{team.emoji}</span>
                    <span className="min-w-0 flex-1 truncate">{team.name}</span>
                    <span className="tabular-nums">
                      {members.length}/{MAX_TEAM_SIZE}
                    </span>
                    <button
                      type="button"
                      aria-label={t.teams.editTeam(team.name)}
                      onClick={() => setForm({ team })}
                      className="flex size-12 items-center justify-center rounded-full border-2 border-ink bg-paper text-ink"
                    >
                      <Pencil className="size-4" strokeWidth={3} />
                    </button>
                  </header>
                }
              >
                {members.map((player) => (
                  <DraggablePlayer
                    key={player.id}
                    player={player}
                    color={team.color}
                    teams={teams}
                    draggable={!searching}
                    onMove={(teamId) => move([{ playerId: player.id, teamId }])}
                  />
                ))}
              </Column>
            );
          })}
        </div>
        <DragOverlay>{dragging && <PlayerChip player={dragging} color={teams.find((x) => x.id === dragging.teamId)?.color} dragging />}</DragOverlay>
      </DndContext>

      <Sheet open={form !== null} onClose={() => setForm(null)} title={form?.team ? t.teams.editSheetTitle : t.teams.newSheetTitle}>
        {form && <TeamForm key={form.team?.id ?? 'new'} team={form.team} taken={teams.map((x) => x.color)} onDone={() => setForm(null)} />}
      </Sheet>
    </div>
  );
}
