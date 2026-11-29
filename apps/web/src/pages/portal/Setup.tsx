import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote, Field, TextInput } from '../../ui/fields.tsx';
import { KeyField, keyReady } from './AiKeys.tsx';
import { finishSetup } from './api.ts';
import { AccountFields, accountReady, Welcome, type NewAccount } from './SignIn.tsx';

/**
 * What a fresh install opens with: whoever gets here first makes the admin account, then adds the AI keys. Nothing is
 * saved until the last step, so leaving halfway leaves the install as fresh as it was.
 */
export function SetupPage() {
  const t = useT();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [account, setAccount] = useState<NewAccount>({ name: '', username: '', password: '' });
  const [again, setAgain] = useState('');
  const [keys, setKeys] = useState({ openai: '', gemini: '' });
  const finish = useMutation({
    mutationFn: (withKeys: boolean) =>
      finishSetup({ ...account, openai: (withKeys && keys.openai.trim()) || null, gemini: (withKeys && keys.gemini.trim()) || null }),
    onSuccess: () => void navigate('/admin', { replace: true }),
  });

  const mismatch = again !== '' && again !== account.password;
  const accountDone = accountReady(account) && again === account.password;
  const keysDone = keyReady(keys.openai) && keyReady(keys.gemini);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 1 && accountDone) setStep(2);
    else if (step === 2 && keysDone && !finish.isPending) finish.mutate(true);
  };

  return (
    <Welcome>
      <div className="text-center">
        <p className="font-display text-lg text-ink-soft">{t.portal.setup.step(step, 2)}</p>
        <h2 className="text-3xl">{step === 1 ? t.portal.setup.welcome : t.portal.setup.keysTitle}</h2>
        <p className="text-ink-soft">{step === 1 ? t.portal.setup.intro : t.portal.setup.keysBody}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4 text-start">
        {step === 1 ? (
          <>
            <p className="font-semibold">{t.portal.setup.youBody}</p>
            <AccountFields value={account} onChange={setAccount} usernameHint={t.portal.setup.usernameHint} />
            <Field
              label={t.portal.setup.confirmPassword}
              hint={mismatch ? <span className="text-cranberry">{t.portal.setup.passwordsDiffer}</span> : undefined}
            >
              <TextInput type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
            </Field>
            <Button type="submit" variant="go" size="lg" block disabled={!accountDone}>
              {t.portal.setup.next}
            </Button>
          </>
        ) : (
          <>
            <KeyField provider="openai" value={keys.openai} onChange={(openai) => setKeys({ ...keys, openai })} />
            <KeyField provider="gemini" value={keys.gemini} onChange={(gemini) => setKeys({ ...keys, gemini })} />
            <ErrorNote error={finish.error} />
            <Button type="submit" variant="go" size="lg" block disabled={!keysDone || finish.isPending}>
              {finish.isPending ? t.portal.setup.finishing : t.portal.setup.finish}
            </Button>
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="plain" size="sm" disabled={finish.isPending} onClick={() => setStep(1)}>
                {t.portal.setup.back}
              </Button>
              <Button variant="plain" size="sm" disabled={finish.isPending} onClick={() => finish.mutate(false)}>
                {t.portal.setup.skipKeys}
              </Button>
            </div>
          </>
        )}
      </form>
    </Welcome>
  );
}
