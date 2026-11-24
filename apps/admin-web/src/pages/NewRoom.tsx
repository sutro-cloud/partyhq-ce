import { adminRoutes, Pin, RoomName, Username, type Account } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { call } from '@web/api/client.ts';
import { Button, LinkButton } from '@web/ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '@web/ui/fields.tsx';
import { Panel, SectionTitle } from '@web/ui/Panel.tsx';
import { ArrowLeft, Dices } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { storeRoom, useMe } from '../api.ts';

const FIRST = ['gravy', 'pumpkin', 'cranberry', 'maple', 'pecan', 'turkey', 'stuffing', 'cider', 'harvest', 'acorn'];
const SECOND = ['bowl', 'brawl', 'feast', 'games', 'cup', 'showdown', 'party', 'bash', 'derby', 'olympics'];
const pick = (words: string[]) => words[Math.floor(Math.random() * words.length)]!;
const suggestName = () => `${pick(FIRST)}-${pick(SECOND)}-${new Date().getFullYear()}`;

/** A first guess at the host's username, from their email: `Jo.Smith+x@…` → `jo.smith`. */
const usernameFrom = (account: Account) =>
  account.email
    .split('@')[0]!
    .split('+')[0]!
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24)
    .padEnd(2, '0');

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
  const settled = useSettled(name.trim().toLowerCase());
  const valid = RoomName.safeParse(settled).success;
  const check = useQuery({
    queryKey: ['room-name', settled],
    queryFn: () => call(adminRoutes.checkRoomName, { body: { name: settled } }),
    enabled: valid,
    staleTime: 5_000,
  });
  if (!name.trim()) return <>Guests type this to join. Letters, numbers, dots and dashes.</>;
  if (!valid) return <span className="text-cranberry">{RoomName.safeParse(name).error?.issues[0]?.message}</span>;
  if (!check.data || settled !== name.trim().toLowerCase()) return <>Checking…</>;
  return check.data.available ? <span className="text-leaf">✓ {settled} is free</span> : <span className="text-cranberry">{check.data.reason}</span>;
}

export function NewRoomPage() {
  const account = useMe().data!.account!;
  const navigate = useNavigate();
  const [name, setName] = useState(suggestName);
  const [hostName, setHostName] = useState(account.name.split(' ')[0] ?? account.name);
  const [hostUsername, setHostUsername] = useState(() => usernameFrom(account));
  const [hostPin, setHostPin] = useState('');
  const create = useMutation({
    mutationFn: () => call(adminRoutes.createRoom, { body: { name, hostName, hostUsername, hostPin } }),
    onSuccess: (room) => {
      storeRoom(room);
      void navigate(`/rooms/${room.id}`, { replace: true });
    },
  });

  const ready = RoomName.safeParse(name).success && hostName.trim() !== '' && Username.safeParse(hostUsername).success && Pin.safeParse(hostPin).success;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !create.isPending) create.mutate();
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <LinkButton to="/" variant="plain" size="icon" aria-label="All rooms">
          <ArrowLeft className="size-5" />
        </LinkButton>
        <SectionTitle className="text-4xl">New room</SectionTitle>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Panel className="flex flex-col gap-4">
          <Field label="Room name" hint={<NameStatus name={name} />}>
            <div className="flex gap-2">
              <TextInput value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32} />
              <Button variant="gold" size="icon" aria-label="Suggest a name" title="Suggest a name" onClick={() => setName(suggestName())}>
                <Dices className="size-6" />
              </Button>
            </div>
          </Field>
        </Panel>
        <Panel className="flex flex-col gap-4">
          <div>
            <h2 className="text-2xl">You, in the room</h2>
            <p className="text-ink-soft">You're the host. Use this username and PIN with the room name to sign in from your phone or the TV.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Your name">
              <TextInput value={hostName} onChange={(e) => setHostName(e.target.value)} maxLength={40} />
            </Field>
            <Field label="Username">
              <TextInput value={hostUsername} onChange={(e) => setHostUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={24} />
            </Field>
            <Field label="PIN" hint="4 to 6 digits">
              <TextInput value={hostPin} onChange={(e) => setHostPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="off" placeholder="••••" />
            </Field>
          </div>
        </Panel>
        <ErrorNote error={create.error} />
        <Button type="submit" variant="go" size="lg" block disabled={!ready || create.isPending}>
          {create.isPending ? 'Setting the table…' : 'Make the room'}
        </Button>
      </form>
    </>
  );
}
