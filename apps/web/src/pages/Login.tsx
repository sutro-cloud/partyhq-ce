import { Pin, ROOM_PARAM, RoomName, routes, Username, type LoginChoices } from '@playgiving/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { call } from '../api/client.ts';
import { meQuery, queryClient, useMe } from '../api/queries.ts';
import { lastRoom, login } from '../api/session.ts';
import { pickedLanguage, rememberPickedLanguage, setLanguage, useI18n, useT } from '../i18n/index.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorNote, Field, Select, TextInput } from '../ui/fields.tsx';
import { LanguagePicker } from '../ui/LanguagePicker.tsx';
import { Panel } from '../ui/Panel.tsx';
import { PinPad } from '../ui/PinPad.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';

type Choice = NonNullable<LoginChoices['players']>[number];

/** A name as the list shows it: two guests with the same name are told apart by their usernames. */
const choiceLabel = (choice: Choice, all: Choice[], sameName: (name: string, username: string) => string) =>
  all.filter((other) => other.name === choice.name).length > 1 ? sameName(choice.name, choice.username) : choice.name;

/** Signs in, then makes a language picked on this page the player's own choice (best effort: Home can set it later). */
async function signIn(room: string, username: string, pin: string) {
  const player = await login(room, username, pin);
  const picked = pickedLanguage();
  if (!picked || player.language === picked) return player;
  try {
    const updated = await call(routes.setMyLanguage, { body: { language: picked } });
    queryClient.setQueryData(meQuery.queryKey, updated.player);
    return updated.player;
  } catch {
    return player;
  }
}

/** First the room; then, in that room, who you are and your PIN. */
export function LoginPage() {
  const me = useMe();
  const { language, t } = useI18n();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const remembered = lastRoom();
  const linked = new URLSearchParams(location.search).get(ROOM_PARAM)?.trim().toLowerCase() || null;
  const [room, setRoom] = useState(linked ?? remembered);
  // A phone that has logged in before starts at its room, one tap from changing it. A link to another room
  // (the TV's QR code) types that room in instead, and the guest confirms it.
  const [step, setStep] = useState<'room' | 'player'>((linked ?? remembered) === remembered && RoomName.safeParse(remembered).success ? 'player' : 'room');

  if (me.data) return <Navigate to={from} replace />;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-3 px-4 py-3 short:gap-2 short:py-2 sm:gap-5 sm:py-6">
      <Wordmark className="text-3xl short:text-2xl sm:text-7xl" />
      <motion.div
        className="w-full"
        initial={{ y: 40, opacity: 0, rotate: -2 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 18 }}
      >
        <Panel className="short:p-3 sm:p-5">
          {step === 'room' ? (
            <RoomStep room={room} setRoom={setRoom} onNext={() => setStep('player')} />
          ) : (
            <PlayerStep room={room} onChangeRoom={() => setStep('room')} />
          )}
        </Panel>
      </motion.div>
      <LanguagePicker
        value={language}
        labeled={false}
        className="w-full max-w-48"
        onChange={(picked) => {
          if (!picked) return;
          rememberPickedLanguage(picked);
          void setLanguage(picked);
        }}
      />
      <Link to="/admin" className="font-display text-lg text-cream underline ink-outline">
        {t.login.adminPortal}
      </Link>
    </div>
  );
}

function RoomStep({ room, setRoom, onNext }: { room: string; setRoom: (room: string) => void; onNext: () => void }) {
  const t = useT();
  const valid = RoomName.safeParse(room);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid.success) onNext();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 short:gap-2 sm:gap-4">
      <h2 className="text-center text-2xl sm:text-3xl">{t.login.whichRoom}</h2>
      <Field label={t.login.room} hint={t.login.roomHint}>
        <TextInput
          name="room"
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="rc2026" // i18n-ignore
          enterKeyHint="next"
          autoFocus
        />
      </Field>
      <Button type="submit" size="lg" variant="go" block disabled={!valid.success}>
        {t.common.next}
      </Button>
    </form>
  );
}

function PlayerStep({ room, onChangeRoom }: { room: string; onChangeRoom: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const roomName = RoomName.parse(room);
  const choices = useQuery({ queryKey: ['loginChoices', roomName], queryFn: () => call(routes.loginChoices, { query: { room: roomName } }), retry: false });
  const players = choices.data?.players?.length ? choices.data.players : null;
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const attempt = useMutation({
    mutationFn: () => signIn(roomName, username, pin),
    onSuccess: () => navigate(from, { replace: true }),
    onError: () => setPin(''),
  });

  // Before anyone has picked a language, a room's own language is the best guess.
  const roomLanguage = choices.data?.language ?? null;
  useEffect(() => {
    if (roomLanguage && !pickedLanguage()) void setLanguage(roomLanguage);
  }, [roomLanguage]);

  const ready = choices.isFetched && Username.safeParse(username).success && Pin.safeParse(pin).success;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !attempt.isPending) attempt.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 short:gap-2 sm:gap-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onChangeRoom}
          className="-ms-2 flex min-h-11 short:min-h-9 items-center gap-0.5 rounded-full px-2 font-semibold text-ink-soft"
          aria-label={t.login.changeRoom}
        >
          <ChevronLeft className="size-5" strokeWidth={3} />
          {t.login.room}
        </button>
        <span className="min-w-0 flex-1 truncate text-end font-display text-xl">{roomName}</span>
      </div>
      {!choices.isFetched ? (
        <p className="text-center font-semibold text-ink-soft">{t.login.findingRoom}</p>
      ) : players ? (
        <Field label={t.login.whoIsPlaying}>
          <Select name="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus>
            <option value="" disabled>
              {t.login.pickYourName}
            </option>
            {players.map((choice) => (
              <option key={choice.username} value={choice.username}>
                {choiceLabel(choice, players, t.login.sameName)}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <Field label={t.login.username}>
          <TextInput
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="auntjo" // i18n-ignore
            enterKeyHint="next"
            autoFocus
          />
        </Field>
      )}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <span className="font-display text-lg leading-none">{t.login.pin}</span>
          <span className="text-end text-sm font-semibold text-ink-soft">{players ? t.login.askHostPin : t.login.askHostUsernameAndPin}</span>
        </div>
        <PinPad value={pin} onChange={setPin} />
      </div>
      <ErrorNote error={attempt.error ?? choices.error} />
      <Button type="submit" size="lg" variant="go" block className="short:min-h-12" disabled={!ready || attempt.isPending}>
        {attempt.isPending ? t.login.checking : t.login.letsPlay}
      </Button>
    </form>
  );
}
