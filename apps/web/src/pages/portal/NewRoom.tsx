import { adminRoutes, issueMessage, Pin, RoomName } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { call } from '../../api/client.ts';
import { Button, LinkButton } from '../../ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { Panel, SectionTitle } from '../../ui/Panel.tsx';
import { ArrowLeft, Dices } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { storeRoom, useMe } from './api.ts';
import { useI18n, useT } from '../../i18n/index.ts';

const FIRST = ['gravy', 'pumpkin', 'cranberry', 'maple', 'pecan', 'turkey', 'stuffing', 'cider', 'harvest', 'acorn'];
const SECOND = ['bowl', 'brawl', 'feast', 'games', 'cup', 'showdown', 'party', 'bash', 'derby', 'olympics'];
const pick = (words: string[]) => words[Math.floor(Math.random() * words.length)]!;
const suggestName = () => `${pick(FIRST)}-${pick(SECOND)}-${new Date().getFullYear()}`;

/** Waits for typing to pause before asking the server about a name. */
function useSettled<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function NameStatus({ name }: { name: string }) {
  const { t, message } = useI18n();
  const settled = useSettled(name.trim().toLowerCase());
  const valid = RoomName.safeParse(settled).success;
  const check = useQuery({
    queryKey: ['room-name', settled],
    queryFn: () => call(adminRoutes.checkRoomName, { body: { name: settled } }),
    enabled: valid,
    staleTime: 5_000,
  });
  if (!name.trim()) return <>{t.portal.newRoom.nameHint}</>;
  if (!valid) return <span className="text-cranberry">{message(issueMessage(RoomName.safeParse(name).error?.issues[0]?.message))}</span>;
  if (!check.data || settled !== name.trim().toLowerCase()) return <>{t.portal.newRoom.checking}</>;
  return check.data.available ? (
    <span className="text-leaf">✓ {t.portal.newRoom.nameFree(settled)}</span>
  ) : (
    <span className="text-cranberry">{check.data.reason}</span>
  );
}

export function NewRoomPage() {
  const t = useT();
  const account = useMe().data!.account!;
  return (
    <>
      <div className="flex items-center gap-3">
        <LinkButton to="/admin" variant="plain" size="icon" aria-label={t.portal.common.allRooms}>
          <ArrowLeft className="size-5" />
        </LinkButton>
        <SectionTitle className="text-4xl">{t.portal.newRoom.title}</SectionTitle>
      </div>
      <RoomForm host={account} />
    </>
  );
}

function RoomForm({ host }: { host: { name: string; username: string } }) {
  const t = useT();
  const navigate = useNavigate();
  const [name, setName] = useState(suggestName);
  const [hostPin, setHostPin] = useState('');
  const create = useMutation({
    mutationFn: () => call(adminRoutes.createRoom, { body: { name, hostPin } }),
    onSuccess: (room) => {
      storeRoom(room);
      void navigate(`/admin/rooms/${room.id}`, { replace: true });
    },
  });

  const ready = RoomName.safeParse(name).success && Pin.safeParse(hostPin).success;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !create.isPending) create.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Panel className="flex flex-col gap-4">
        <Field label={t.portal.common.roomName} hint={<NameStatus name={name} />}>
          <div className="flex gap-2">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32} />
            <Button
              variant="gold"
              size="icon"
              aria-label={t.portal.newRoom.suggestName}
              title={t.portal.newRoom.suggestName}
              onClick={() => setName(suggestName())}
            >
              <Dices className="size-6" />
            </Button>
          </div>
        </Field>
      </Panel>
      <Panel className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl">{t.portal.newRoom.youTitle}</h2>
          <p className="text-ink-soft">{t.portal.newRoom.youBody}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t.portal.common.displayName}>
            <TextInput value={host.name} readOnly tabIndex={-1} className="bg-ink/5" />
          </Field>
          <Field label={t.portal.common.username} hint={t.portal.newRoom.usernameHint}>
            <TextInput value={host.username} readOnly tabIndex={-1} className="bg-ink/5" />
          </Field>
          <Field label={t.portal.newRoom.pin} hint={t.portal.newRoom.pinHint}>
            <TextInput
              value={hostPin}
              onChange={(e) => setHostPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••"
            />
          </Field>
        </div>
      </Panel>
      <ErrorNote error={create.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || create.isPending}>
        {create.isPending ? t.portal.newRoom.makingRoom : t.portal.newRoom.makeRoom}
      </Button>
    </form>
  );
}
