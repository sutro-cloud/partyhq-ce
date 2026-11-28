import { Pin } from '@playgiving/shared';
import { useState, type FormEvent } from 'react';
import { useApi } from '../api/queries.ts';
import { useT } from '../i18n/index.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '../ui/fields.tsx';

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

/** Asks for the current PIN, then the new one twice. */
export function ChangePinForm({ onDone }: { onDone: () => void }) {
  const t = useT();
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
      <Field label={t.pin.current}>
        <PinInput value={currentPin} onChange={setCurrentPin} autoComplete="current-password" autoFocus />
      </Field>
      <Field label={t.pin.new} hint={t.pin.newHint}>
        <PinInput value={newPin} onChange={setNewPin} autoComplete="new-password" />
      </Field>
      <Field label={t.pin.newAgain}>
        <PinInput value={again} onChange={setAgain} autoComplete="new-password" />
      </Field>
      {mismatch && <p className="text-sm font-semibold text-cranberry">{t.pin.mismatch}</p>}
      <ErrorNote error={change.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || change.isPending}>
        {change.isPending ? t.common.saving : t.pin.change}
      </Button>
      <p className="text-center text-sm font-semibold text-ink-soft">
        {t.pin.aftermath}
      </p>
    </form>
  );
}
