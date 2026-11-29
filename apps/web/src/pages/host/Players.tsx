import { MAX_PLAYERS, MAX_TEAM_SIZE, type Player, type PlayerId, type Role, type Team, type TeamId } from '@playgiving/shared';
import { Info, Palette, Trash2, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useApi, useAvatarStyle, useHealth, usePlayers, useTeams } from '../../api/queries.ts';
import { suggestUsername } from '../../lib/text.ts';
import { Avatar, TeamBadge } from '../../ui/Avatar.tsx';
import { AvatarStudio } from '../AvatarStudio.tsx';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote, Field, Segmented, Select, TextInput } from '../../ui/fields.tsx';
import { Empty, Loading } from '../../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { useT } from '../../i18n/index.ts';
import { matchesQuery } from '../../lib/search.ts';
import { SearchField } from '../../ui/SearchField.tsx';
import type { Catalog } from '../../i18n/index.ts';

const roleOptions = (t: Catalog) =>
  [
    { value: 'player', label: t.players.rolePlayer },
    { value: 'admin', label: t.players.roleHost },
  ] as const satisfies readonly { value: Role; label: string }[];

const NO_TEAM = '';

/** A full team can't be picked, unless the player is already on it. */
function TeamSelect({
  teams,
  value,
  onChange,
  current = null,
}: {
  teams: Team[];
  value: TeamId | null;
  onChange: (teamId: TeamId | null) => void;
  current?: TeamId | null;
}) {
  const t = useT();
  const players = usePlayers().data ?? [];
  const full = (team: Team) => team.id !== current && players.filter((p) => p.teamId === team.id).length >= MAX_TEAM_SIZE;
  return (
    <Select value={value ?? NO_TEAM} onChange={(e) => onChange(e.target.value === NO_TEAM ? null : (e.target.value as TeamId))}>
      <option value={NO_TEAM}>{t.players.noTeamYet}</option>
      {teams.map((team) => (
        <option key={team.id} value={team.id} disabled={full(team)}>
          {team.emoji} {team.name}
          {full(team) ? ` · ${t.players.teamFull}` : ''}
        </option>
      ))}
    </Select>
  );
}

function AddPlayerForm({ teams, onDone }: { teams: Team[]; onDone: () => void }) {
  const t = useT();
  const create = useApi('createPlayer');
  const [name, setName] = useState('');
  const [username, setUsername] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<Role>('player');
  const [teamId, setTeamId] = useState<TeamId | null>(null);
  const handle = username ?? suggestUsername(name);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ body: { name, username: handle, pin, role, teamId } }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t.players.name}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder={t.players.namePlaceholder} autoFocus maxLength={40} />
      </Field>
      <Field label={t.players.username} hint={t.players.usernameHint}>
        <TextInput
          value={handle}
          onChange={(e) => setUsername(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={t.players.usernamePlaceholder}
        />
      </Field>
      <Field label={t.players.pin} hint={t.players.pinHint}>
        <TextInput value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="1234" />
      </Field>
      <Field label={t.players.team}>
        <TeamSelect teams={teams} value={teamId} onChange={setTeamId} />
      </Field>
      <Segmented value={role} onChange={setRole} options={roleOptions(t)} />
      <ErrorNote error={create.error} />
      <Button type="submit" variant="go" size="lg" block disabled={create.isPending || !name.trim() || !handle || pin.length < 4}>
        {t.players.addPlayer}
      </Button>
    </form>
  );
}

/** Shows the image every AI avatar copies its look from, so the whole cast stays in one style. */
function StyleReference() {
  const t = useT();
  const aiOn = useHealth().data?.ai.avatars === true;
  const style = useAvatarStyle().data;
  const setStyle = useApi('setAvatarStyle');
  if (!aiOn || !style) return null;
  return (
    <Panel className="flex items-center gap-3">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-ink bg-oat">
        {style.url ? (
          <img src={style.url} alt={t.players.styleReferenceAlt} className="size-full object-cover" />
        ) : (
          <Palette className="size-7 text-ink-soft" strokeWidth={2.5} />
        )}
      </div>
      <p className="min-w-0 flex-1 text-sm font-semibold text-ink-soft">{style.url ? t.players.styleSet : t.players.styleUnset}</p>
      {style.url && (
        <Button variant="plain" size="sm" disabled={setStyle.isPending} onClick={() => setStyle.mutate({ body: { playerId: null } })}>
          {t.players.clearStyle}
        </Button>
      )}
    </Panel>
  );
}

function PlayerEditor({ player, teams, onDone }: { player: Player; teams: Team[]; onDone: () => void }) {
  const t = useT();
  const update = useApi('updatePlayer');
  const remove = useApi('deletePlayer');
  const [name, setName] = useState(player.name);
  const [username, setUsername] = useState(player.username);
  const [pin, setPin] = useState('');
  const [role, setRole] = useState(player.role);
  const [teamId, setTeamId] = useState(player.teamId);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const team = teams.find((x) => x.id === player.teamId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({ params: { id: player.id }, body: { name, username, role, teamId, ...(pin ? { pin } : {}) } }, { onSuccess: onDone });
  };

  return (
    <div className="flex flex-col gap-5">
      <AvatarStudio player={player} team={team} host />
      <form onSubmit={submit} className="flex flex-col gap-4 border-t-[3px] border-dashed border-ink/30 pt-4">
        <Field label={t.players.name}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </Field>
        <Field label={t.players.username}>
          <TextInput value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Field>
        <Field label={t.players.newPin} hint={t.players.newPinHint}>
          <TextInput value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="••••" />
        </Field>
        <Field label={t.players.team}>
          <TeamSelect teams={teams} value={teamId} onChange={setTeamId} current={player.teamId} />
        </Field>
        <Segmented value={role} onChange={setRole} options={roleOptions(t)} />
        <ErrorNote error={update.error ?? remove.error} />
        <Button type="submit" variant="go" size="lg" block disabled={update.isPending || !name.trim() || (pin !== '' && pin.length < 4)}>
          {t.common.save}
        </Button>
      </form>
      {confirmingDelete ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="plain" onClick={() => setConfirmingDelete(false)}>
            {t.players.keep}
          </Button>
          <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate({ params: { id: player.id } }, { onSuccess: onDone })}>
            {t.players.confirmDelete}
          </Button>
        </div>
      ) : (
        <Button variant="plain" onClick={() => setConfirmingDelete(true)}>
          <Trash2 className="size-5" strokeWidth={2.75} />
          {t.players.deletePlayer}
        </Button>
      )}
    </div>
  );
}

function PlayerCard({ player, team, index, onOpen }: { player: Player; team: Team | undefined; index: number; onOpen: () => void }) {
  const t = useT();
  const job = player.avatarJob.status;
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.97 }}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24, delay: Math.min(index, 12) * 0.03 }}
      className="text-start"
    >
      <Panel className="flex h-full items-center gap-3 p-3">
        <div className="relative shrink-0">
          <Avatar player={player} color={team?.color} size="4.5rem" />
          {job === 'generating' && <span className="absolute inset-0 animate-shimmer rounded-full shimmer" />}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-1">
          <span className="max-w-full truncate font-display text-2xl leading-tight">{player.name}</span>
          <span className="max-w-full truncate text-sm font-semibold text-ink-soft">@{player.username}</span>
          <span className="flex flex-wrap items-center gap-1.5">
            {team ? <TeamBadge team={team} size="sm" /> : <Chip className="bg-oat px-2.5 py-0.5">{t.players.noTeam}</Chip>}
            {player.role === 'admin' && <Chip className="bg-ink px-2.5 py-0.5 text-cream">{t.players.roleHost}</Chip>}
            {job === 'generating' && <Chip className="bg-grape px-2.5 py-0.5 text-white">{t.players.drawing}</Chip>}
            {job === 'failed' && <Chip className="bg-cranberry px-2.5 py-0.5 text-white">{t.players.avatarFailed}</Chip>}
            {job === 'idle' && !player.avatarUrl && <Chip className="px-2.5 py-0.5">{player.photoUrl ? t.players.photoOnly : t.players.noPhoto}</Chip>}
          </span>
        </div>
      </Panel>
    </motion.button>
  );
}

export function PlayersPage() {
  const t = useT();
  const players = usePlayers().data;
  const teams = useTeams().data;
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<PlayerId | null>(null);
  const [query, setQuery] = useState('');
  const [showLimit, setShowLimit] = useState(false);
  if (!players || !teams) return <Loading />;
  const editing = players.find((p) => p.id === editingId);
  const teamName = (player: (typeof players)[number]) => teams.find((x) => x.id === player.teamId)?.name;
  const shown = players.filter((player) => matchesQuery(query, [player.name, player.username, teamName(player)]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <SectionTitle className="text-4xl">{t.players.title}</SectionTitle>
          <span className="font-display text-2xl text-cream tabular-nums ink-outline-thin">({players.length})</span>
          {/* The room's limit waits behind a tap: it only matters to a host close to it. */}
          <button
            type="button"
            aria-expanded={showLimit}
            aria-controls="players-limit"
            aria-label={t.ui.moreAbout(t.players.title)}
            onClick={() => setShowLimit(!showLimit)}
            className="flex size-10 items-center justify-center rounded-full text-cream ink-outline-thin"
          >
            <Info className="size-6" strokeWidth={2.75} />
          </button>
        </div>
        <Button onClick={() => setAdding(true)} disabled={players.length >= MAX_PLAYERS}>
          <UserPlus className="size-5" strokeWidth={2.75} />
          {t.players.add}
        </Button>
      </div>
      {showLimit && (
        <p id="players-limit" className="-mt-2 ps-1 text-sm font-semibold text-cream ink-outline-thin">
          {t.players.limit(MAX_PLAYERS)}
        </p>
      )}
      <StyleReference />
      {players.length > 0 && <SearchField value={query} onChange={setQuery} label={t.players.searchLabel} placeholder={t.players.searchPlaceholder} />}
      {players.length > 0 && shown.length === 0 && <Empty emoji="🔎" title={t.players.noMatch} />}
      {players.length === 0 && (
        <Empty emoji="🙋" title={t.players.emptyTitle}>
          {t.players.emptyBody}
        </Empty>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((player, i) => (
          <PlayerCard key={player.id} player={player} team={teams.find((x) => x.id === player.teamId)} index={i} onOpen={() => setEditingId(player.id)} />
        ))}
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title={t.players.addSheetTitle}>
        <AddPlayerForm teams={teams} onDone={() => setAdding(false)} />
      </Sheet>
      <Sheet open={editing !== undefined} onClose={() => setEditingId(null)} title={editing?.name ?? t.players.playerFallback}>
        {editing && <PlayerEditor key={editing.id} player={editing} teams={teams} onDone={() => setEditingId(null)} />}
      </Sheet>
    </div>
  );
}
