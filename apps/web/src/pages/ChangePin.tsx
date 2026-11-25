import { Pin } from '@playgiving/shared';
import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApi } from '../api/queries.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '../ui/fields.tsx';
import { Sheet } from '../ui/Sheet.tsx';

const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

function PinInput({ value, onChange, autoComplete, autoFocus }: { value: string; onChange: (pin: string) => void; autoComplete: string; autoFocus?: boolean }) {
  return (
    <TextInput
      type="password"
      inputMode="numeric"
      autoComplete={autoComplete}
      value={value}
      onChange={(e) => onChange(digits(e.target.value))}
      autoFocus={autoFocus}
      className="text-center font-display text-2xl tracking-[0.4em]"
    />
  );
}

function ChangePinForm({ onDone }: { onDone: () => void }) {
  const change = useApi('changePin');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [again, setAgain] = useState('');
  const mismatch = again.length >= newPin.length && again !== '' && again !== newPin;
  const ready = Pin.safeParse(currentPin).success && Pin.safeParse(newPin).success && again === newPin;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !change.isPending) change.mutate({ body: { currentPin, newPin } }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Current PIN">
        <PinInput value={currentPin} onChange={setCurrentPin} autoComplete="current-password" autoFocus />
      </Field>
      <Field label="New PIN" hint="4 to 6 digits.">
        <PinInput value={newPin} onChange={setNewPin} autoComplete="new-password" />
      </Field>
      <Field label="New PIN again">
        <PinInput value={again} onChange={setAgain} autoComplete="new-password" />
      </Field>
      {mismatch && <p className="text-sm font-semibold text-cranberry">The two new PINs don't match.</p>}
      <ErrorNote error={change.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || change.isPending}>
        {change.isPending ? 'Saving…' : 'Change my PIN'}
      </Button>
      <p className="text-center text-sm font-semibold text-ink-soft">
        This phone stays logged in; any other phone logged in as you is logged out. Forgot it? The host can set a new one.
      </p>
    </form>
  );
}

/** The way to a new PIN from Home: a quiet button, and a sheet that asks for the current PIN first. */
export function ChangePinButton() {
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => (setChanged(false), setOpen(true))}
        className="inline-flex min-h-11 items-center gap-1.5 self-center rounded-full px-3 font-display text-lg text-cream ink-outline"
      >
        <KeyRound className="size-5" strokeWidth={2.75} />
        {changed ? 'PIN changed' : 'Change my PIN'}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Change my PIN">
        {/* Remounted on each open, so the fields start empty. */}
        {open && <ChangePinForm onDone={() => (setChanged(true), setOpen(false))} />}
      </Sheet>
    </>
  );
}
