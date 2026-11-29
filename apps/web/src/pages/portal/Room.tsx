import { adminRoutes, Pin, RoomName } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { call } from '../../api/client.ts';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { Panel, SectionTitle } from '../../ui/Panel.tsx';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PLAY_URL, queryClient, roomQuery, roomsQuery, storeRoom } from './api.ts';
import { Loading } from './brand.tsx';
import { Interpolate, useT } from '../../i18n/index.ts';
import { CopyButton, OpenButtons, RoomCounts, shortUrl } from './parts.tsx';

function RenameForm({ id, current }: { id: string; current: string }) {
  const t = useT();
  const [name, setName] = useState(current);
  const rename = useMutation({ mutationFn: () => call(adminRoutes.renameRoom, { params: { id }, body: { name } }), onSuccess: storeRoom });
  const changed = name.trim().toLowerCase() !== current;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (changed && RoomName.safeParse(name).success) rename.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label={t.portal.common.roomName} hint={t.portal.room.renameHint}>
        <div className="flex gap-2">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32} />
          <Button type="submit" variant="go" disabled={!changed || rename.isPending}>
            {t.portal.common.save}
          </Button>
        </div>
      </Field>
      <ErrorNote error={rename.error} />
    </form>
  );
}

function HostPinForm({ id }: { id: string }) {
  const t = useT();
  const [pin, setPin] = useState('');
  const save = useMutation({ mutationFn: () => call(adminRoutes.setHostPin, { params: { id }, body: { pin } }), onSuccess: () => setPin('') });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (Pin.safeParse(pin).success) save.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label={t.portal.room.newPin} hint={t.portal.room.newPinHint}>
        <div className="flex gap-2">
          <TextInput
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="off"
            placeholder={t.portal.room.pinPlaceholder}
          />
          <Button type="submit" variant="go" disabled={!Pin.safeParse(pin).success || save.isPending}>
            {t.portal.common.save}
          </Button>
        </div>
      </Field>
      {save.isSuccess && <p className="font-semibold text-leaf">✓ {t.portal.room.pinChanged}</p>}
      <ErrorNote error={save.error} />
    </form>
  );
}

export function RoomPage() {
  const t = useT();
  const id = useParams().id!;
  const navigate = useNavigate();
  const playUrl = PLAY_URL;
  const room = useQuery(roomQuery(id));
  const [confirmSheet, confirm] = useConfirm();
  const remove = useMutation({
    mutationFn: () => call(adminRoutes.deleteRoom, { params: { id } }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: roomQuery(id).queryKey });
      await queryClient.invalidateQueries({ queryKey: roomsQuery.queryKey, exact: true });
      void navigate('/admin', { replace: true });
    },
  });

  if (room.isPending) return <Loading />;
  if (room.error) {
    return (
      <Panel className="flex flex-col gap-3">
        <ErrorNote error={room.error} />
        <LinkButton to="/admin" variant="plain">
          {t.portal.common.backToRooms}
        </LinkButton>
      </Panel>
    );
  }
  const r = room.data;
  const invite = t.portal.room.invite(playUrl, r.name);

  return (
    <>
      <div className="flex items-center gap-3">
        <LinkButton to="/admin" variant="plain" size="icon" aria-label={t.portal.common.allRooms}>
          <ArrowLeft className="size-5" />
        </LinkButton>
        <SectionTitle className="min-w-0 truncate text-4xl sm:text-5xl">{r.name}</SectionTitle>
      </div>

      <Panel className="flex flex-col gap-4">
        <h2 className="text-2xl">{t.portal.room.startParty}</h2>
        <OpenButtons room={r} size="lg" />
        <p className="text-ink-soft">
          <Interpolate
            text={r.host ? t.portal.room.openWithHost : t.portal.room.openWithoutHost}
            values={{ host: <b>{r.host?.name}</b>, url: <b>{shortUrl(playUrl)}</b>, room: <b>{r.name}</b>, username: <b>{r.host?.username}</b> }}
          />
        </p>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border-[2.5px] border-ink bg-paper p-3">
          <p className="min-w-0 flex-1 font-semibold">
            <Interpolate text={t.portal.room.guestsOpen} values={{ url: <b>{shortUrl(playUrl)}</b>, room: <b>{r.name}</b> }} />
          </p>
          <CopyButton text={invite} label={t.portal.room.copyInvite} />
        </div>
        <RoomCounts room={r} />
      </Panel>

      <Panel className="flex flex-col gap-5">
        <RenameForm key={r.name} id={id} current={r.name} />
        <HostPinForm id={id} />
      </Panel>

      <Panel className="flex flex-col gap-3 bg-paper">
        <h2 className="text-2xl">{t.portal.room.deleteTitle}</h2>
        <p className="text-ink-soft">{t.portal.room.deleteBody}</p>
        <ErrorNote error={remove.error} />
        <Button
          variant="danger"
          className="self-start"
          disabled={remove.isPending}
          onClick={() =>
            confirm({
              title: t.portal.room.confirmDelete(r.name),
              body: t.portal.room.cannotUndo,
              confirm: t.portal.room.deleteRoom,
              variant: 'danger',
              onConfirm: () => remove.mutate(),
            })
          }
        >
          <Trash2 className="size-5" /> {t.portal.room.deleteRoom}
        </Button>
      </Panel>
      {confirmSheet}
    </>
  );
}
