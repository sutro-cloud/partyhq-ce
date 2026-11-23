import { Pin, RoomName, Username } from '@playgiving/shared';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useMe } from '../api/queries.ts';
import { lastRoom, login } from '../api/session.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '../ui/fields.tsx';
import { Panel } from '../ui/Panel.tsx';
import { PinPad } from '../ui/PinPad.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';

export function LoginPage() {
  const me = useMe();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [room, setRoom] = useState(lastRoom);
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const attempt = useMutation({
    mutationFn: () => login(room, username, pin),
    onSuccess: () => navigate(from, { replace: true }),
    onError: () => setPin(''),
  });

  if (me.data) return <Navigate to={from} replace />;

  const ready = RoomName.safeParse(room).success && Username.safeParse(username).success && Pin.safeParse(pin).success;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !attempt.isPending) attempt.mutate();
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-6">
      <Wordmark className="text-6xl sm:text-7xl" />
      <motion.div
        className="w-full"
        initial={{ y: 40, opacity: 0, rotate: -2 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 18 }}
      >
        <Panel className="p-5">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <h2 className="text-center text-3xl">Who's playing?</h2>
            <Field label="Room">
              <TextInput
                name="room"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="rc2026"
                enterKeyHint="next"
              />
            </Field>
            <Field label="Username">
              <TextInput
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="auntjo"
                enterKeyHint="next"
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="pl-1 font-display text-lg leading-none">PIN</span>
              <PinPad value={pin} onChange={setPin} />
            </div>
            <ErrorNote error={attempt.error} />
            <Button type="submit" size="lg" variant="go" block disabled={!ready || attempt.isPending}>
              {attempt.isPending ? 'Checking…' : "Let's play!"}
            </Button>
          </form>
        </Panel>
      </motion.div>
      <p className="rounded-full bg-ink/80 px-4 py-1.5 text-center font-semibold text-cream">Ask the host for the room, your username, and PIN</p>
    </div>
  );
}
