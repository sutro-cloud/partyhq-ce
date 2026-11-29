import { Password, Username } from '@playgiving/shared';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote, Field, Segmented, TextInput } from '../../ui/fields.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { signIn, signUp } from './api.ts';
import { PortalLanguagePicker, Title } from './brand.tsx';

export type NewAccount = { name: string; username: string; password: string };

/** Who a new account is in its rooms, and its password: the setup wizard's first step, and Create account. */
export function AccountFields({ value, onChange, usernameHint }: { value: NewAccount; onChange: (next: NewAccount) => void; usernameHint: string }) {
  const t = useT();
  return (
    <>
      <Field label={t.portal.common.displayName}>
        <TextInput value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} autoComplete="name" maxLength={40} />
      </Field>
      <Field label={t.portal.common.username} hint={usernameHint}>
        <TextInput
          value={value.username}
          onChange={(e) => onChange({ ...value, username: e.target.value })}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={24}
        />
      </Field>
      <Field label={t.portal.signIn.password} hint={t.portal.signIn.passwordHint}>
        <TextInput type="password" value={value.password} onChange={(e) => onChange({ ...value, password: e.target.value })} autoComplete="new-password" />
      </Field>
    </>
  );
}

export const accountReady = ({ name, username, password }: NewAccount) =>
  name.trim() !== '' && Username.safeParse(username).success && Password.safeParse(password).success;

type Mode = 'signIn' | 'signUp';

function SignInForm({ signUpOpen }: { signUpOpen: boolean }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>('signIn');
  const [account, setAccount] = useState<NewAccount>({ name: '', username: '', password: '' });
  const signingUp = mode === 'signUp';
  const attempt = useMutation({ mutationFn: () => (signingUp ? signUp(account) : signIn(account)) });
  const ready = signingUp ? accountReady(account) : Username.safeParse(account.username).success && account.password !== '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !attempt.isPending) attempt.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 text-start">
      {signUpOpen && (
        <Segmented
          value={mode}
          onChange={(next) => {
            setMode(next);
            attempt.reset();
          }}
          options={[
            { value: 'signIn', label: t.portal.signIn.signIn },
            { value: 'signUp', label: t.portal.signIn.createAccount },
          ]}
        />
      )}
      {signingUp ? (
        <AccountFields value={account} onChange={setAccount} usernameHint={t.portal.setup.usernameHint} />
      ) : (
        <>
          <Field label={t.portal.common.username}>
            <TextInput
              value={account.username}
              onChange={(e) => setAccount({ ...account, username: e.target.value })}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </Field>
          <Field label={t.portal.signIn.password} hint={t.portal.signIn.forgot}>
            <TextInput
              type="password"
              value={account.password}
              onChange={(e) => setAccount({ ...account, password: e.target.value })}
              autoComplete="current-password"
            />
          </Field>
        </>
      )}
      <ErrorNote error={attempt.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || attempt.isPending}>
        {signingUp ? t.portal.signIn.createAccount : t.portal.signIn.signIn}
      </Button>
    </form>
  );
}

/** The portal's full-page frame before sign-in: the wordmark over one panel. */
export function Welcome({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-6">
      <div className="self-end">
        <PortalLanguagePicker />
      </div>
      <Title className="text-6xl sm:text-7xl" />
      <p className="text-center font-display text-2xl text-cream ink-outline">{t.portal.common.hostHq}</p>
      <motion.div
        className="w-full"
        initial={{ y: 40, opacity: 0, rotate: -2 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 18 }}
      >
        <Panel className="flex flex-col gap-4 p-5">{children}</Panel>
      </motion.div>
    </div>
  );
}

export function SignInPage({ signUpOpen }: { signUpOpen: boolean }) {
  const t = useT();
  return (
    <Welcome>
      <div className="text-center">
        <h2 className="text-3xl">{t.portal.signIn.heading}</h2>
        <p className="text-lg text-ink-soft">{t.portal.signIn.intro}</p>
      </div>
      <SignInForm signUpOpen={signUpOpen} />
    </Welcome>
  );
}
