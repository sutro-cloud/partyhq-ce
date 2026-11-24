import { adminRoutes, Pin, RoomName } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { call } from '@web/api/client.ts';
import { Button, LinkButton } from '@web/ui/Button.tsx';
import { useConfirm } from '@web/ui/Confirm.tsx';
import { ErrorNote, Field, TextInput } from '@web/ui/fields.tsx';
import { Panel, SectionTitle } from '@web/ui/Panel.tsx';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { queryClient, roomQuery, roomsQuery, storeRoom, useMe } from '../api.ts';
import { Loading } from '../brand.tsx';
import { CopyButton, OpenButtons, RoomCounts, shortUrl } from './parts.tsx';

function RenameForm({ id, current }: { id: string; current: string }) {
  const [name, setName] = useState(current);
  const rename = useMutation({ mutationFn: () => call(adminRoutes.renameRoom, { params: { id }, body: { name } }), onSuccess: storeRoom });
  const changed = name.trim().toLowerCase() !== current;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (changed && RoomName.safeParse(name).success) rename.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="Room name" hint="Guests type this to join. Renaming doesn't sign anyone out, but tell them the new name.">
        <div className="flex gap-2">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32} />
          <Button type="submit" variant="go" disabled={!changed || rename.isPending}>
            Save
          </Button>
        </div>
      </Field>
      <ErrorNote error={rename.error} />
    </form>
  );
}

function HostPinForm({ id }: { id: string }) {
  const [pin, setPin] = useState('');
  const save = useMutation({ mutationFn: () => call(adminRoutes.setHostPin, { params: { id }, body: { pin } }), onSuccess: () => setPin('') });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (Pin.safeParse(pin).success) save.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="New host PIN" hint="Changing it signs the host out on every phone and TV.">
        <div className="flex gap-2">
          <TextInput value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="off" placeholder="4 to 6 digits" />
          <Button type="submit" variant="go" disabled={!Pin.safeParse(pin).success || save.isPending}>
            Save
          </Button>
        </div>
      </Field>
      {save.isSuccess && <p className="font-semibold text-leaf">✓ PIN changed.</p>}
      <ErrorNote error={save.error} />
    </form>
  );
}

export function RoomPage() {
  const id = useParams().id!;
  const navigate = useNavigate();
  const playUrl = useMe().data?.playUrl ?? '';
  const room = useQuery(roomQuery(id));
  const [confirmSheet, confirm] = useConfirm();
  const remove = useMutation({
    mutationFn: () => call(adminRoutes.deleteRoom, { params: { id } }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: roomQuery(id).queryKey });
      await queryClient.invalidateQueries({ queryKey: roomsQuery.queryKey, exact: true });
      void navigate('/', { replace: true });
    },
  });

  if (room.isPending) return <Loading />;
  if (room.error) {
    return (
      <Panel className="flex flex-col gap-3">
        <ErrorNote error={room.error} />
        <LinkButton to="/" variant="plain">
          Back to your rooms
        </LinkButton>
      </Panel>
    );
  }
  const r = room.data;
  const invite = `Join the party at ${playUrl}: room ${r.name}`;

  return (
    <>
      <div className="flex items-center gap-3">
        <LinkButton to="/" variant="plain" size="icon" aria-label="All rooms">
          <ArrowLeft className="size-5" />
        </LinkButton>
        <SectionTitle className="min-w-0 truncate text-4xl sm:text-5xl">{r.name}</SectionTitle>
      </div>

      <Panel className="flex flex-col gap-4">
        <h2 className="text-2xl">Start the party</h2>
        <OpenButtons room={r} size="lg" />
        <p className="text-ink-soft">
          Each button opens a new tab signed in as {r.host ? <b>{r.host.name}</b> : 'the host'}. On another device, open <b>{shortUrl(playUrl)}</b> and sign in with room{' '}
          <b>{r.name}</b>
          {r.host && (
            <>
              , username <b>{r.host.username}</b>
            </>
          )}{' '}
          and your PIN.
        </p>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border-[2.5px] border-ink bg-paper p-3">
          <p className="min-w-0 flex-1 font-semibold">
            Guests open <b>{shortUrl(playUrl)}</b> and type room <b>{r.name}</b>.
          </p>
          <CopyButton text={invite} label="Copy invite" />
        </div>
        <RoomCounts room={r} />
      </Panel>

      <Panel className="flex flex-col gap-5">
        <RenameForm key={r.name} id={id} current={r.name} />
        <HostPinForm id={id} />
      </Panel>

      <Panel className="flex flex-col gap-3 bg-paper">
        <h2 className="text-2xl">Delete this room</h2>
        <p className="text-ink-soft">Its players, teams, games, scores, photos and avatars go for good, and everyone in it is signed out.</p>
        <ErrorNote error={remove.error} />
        <Button
          variant="danger"
          className="self-start"
          disabled={remove.isPending}
          onClick={() =>
            confirm({
              title: `Delete ${r.name}?`,
              body: 'This cannot be undone.',
              confirm: 'Delete room',
              variant: 'danger',
              onConfirm: () => remove.mutate(),
            })
          }
        >
          <Trash2 className="size-5" /> Delete room
        </Button>
      </Panel>
      {confirmSheet}
    </>
  );
}
