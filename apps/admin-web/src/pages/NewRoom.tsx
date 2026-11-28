import { adminRoutes, issueMessage, Pin, RoomName } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { call } from '@web/api/client.ts';
import { Button, LinkButton } from '@web/ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '@web/ui/fields.tsx';
import { Panel, SectionTitle } from '@web/ui/Panel.tsx';
import { ArrowLeft, Dices } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { storeRoom, useMe } from '../api.ts';
import { useI18n, useT } from '../i18n/index.ts';
import { HostProfileForm } from './HostProfile.tsx';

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
  if (!name.trim()) return <>{t.newRoom.nameHint}</>;
  if (!valid) return <span className="text-cranberry">{message(issueMessage(RoomName.safeParse(name).error?.issues[0]?.message))}</span>;
  if (!check.data || settled !== name.trim().toLowerCase()) return <>{t.newRoom.checking}</>;
  return check.data.available ? <span className="text-leaf">✓ {t.newRoom.nameFree(settled)}</span> : <span className="text-cranberry">{check.data.reason}</span>;
}

export function NewRoomPage() {
  const t = useT();
  const account = useMe().data!.account!;
  return (
    <>
      <div className="flex items-center gap-3">
        <LinkButton to="/" variant="plain" size="icon" aria-label={t.common.allRooms}>
          <ArrowLeft className="size-5" />
        </LinkButton>
        <SectionTitle className="text-4xl">{t.newRoom.title}</SectionTitle>
      </div>
      {account.username && account.name ? <RoomForm host={{ name: account.name, username: account.username }} /> : <HostProfileForm account={account} />}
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
      void navigate(`/rooms/${room.id}`, { replace: true });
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
        <Field label={t.common.roomName} hint={<NameStatus name={name} />}>
          <div className="flex gap-2">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32} />
            <Button variant="gold" size="icon" aria-label={t.newRoom.suggestName} title={t.newRoom.suggestName} onClick={() => setName(suggestName())}>
              <Dices className="size-6" />
            </Button>
          </div>
        </Field>
      </Panel>
      <Panel className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl">{t.newRoom.youTitle}</h2>
          <p className="text-ink-soft">{t.newRoom.youBody}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t.common.displayName}>
            <TextInput value={host.name} readOnly tabIndex={-1} className="bg-ink/5" />
          </Field>
          <Field label={t.common.username} hint={t.newRoom.usernameHint}>
            <TextInput value={host.username} readOnly tabIndex={-1} className="bg-ink/5" />
          </Field>
          <Field label={t.newRoom.pin} hint={t.newRoom.pinHint}>
            <TextInput value={hostPin} onChange={(e) => setHostPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="off" placeholder="••••" />
          </Field>
        </div>
      </Panel>
      <ErrorNote error={create.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || create.isPending}>
        {create.isPending ? t.newRoom.makingRoom : t.newRoom.makeRoom}
      </Button>
    </form>
  );
}
