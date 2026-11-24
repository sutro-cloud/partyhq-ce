import { Username, type Account } from '@playgiving/shared';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@web/ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '@web/ui/fields.tsx';
import { Panel } from '@web/ui/Panel.tsx';
import { useState, type FormEvent } from 'react';
import { setHostProfile } from '../api.ts';

/** A first guess from the email: `Jo.Smith+x@…` → `jo.smith`. */
const usernameFrom = (email: string) =>
  email
    .split('@')[0]!
    .split('+')[0]!
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24)
    .padEnd(2, '0');

/** Asked once, before the account's first room: who the host is in every room they make. */
export function HostProfileForm({ account }: { account: Account }) {
  const [name, setName] = useState(account.name ?? '');
  const [username, setUsername] = useState(() => usernameFrom(account.email));
  const save = useMutation({ mutationFn: () => setHostProfile({ name, username }) });
  const parsed = Username.safeParse(username);
  const ready = name.trim() !== '' && parsed.success;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !save.isPending) save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Panel className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl">First, who are you at the party?</h2>
          <p className="text-ink-soft">
            You're the host in every room you make, so you play too. Guests see your display name on the TV and the scoreboard. You sign in to the game on your phone or
            the TV with your username, the room name, and the room's PIN.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Display name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" maxLength={40} autoFocus />
          </Field>
          <Field
            label="Username"
            hint={parsed.success ? "It's yours alone, the same in every room, and can't change later." : <span className="text-cranberry">{parsed.error.issues[0]?.message}</span>}
          >
            <TextInput value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={24} />
          </Field>
        </div>
      </Panel>
      <ErrorNote error={save.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || save.isPending}>
        Next: the room
      </Button>
    </form>
  );
}
