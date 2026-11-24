import { Email, Password } from '@playgiving/shared';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@web/ui/Button.tsx';
import { ErrorNote, Field, Segmented, TextInput } from '@web/ui/fields.tsx';
import { Panel } from '@web/ui/Panel.tsx';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { passwordSignIn } from '../api.ts';
import { Title } from '../brand.tsx';

const PROBLEMS: Record<string, string> = {
  'not-allowed': "That Google account isn't on the guest list for this site. Ask whoever runs it to add your email.",
  cancelled: 'Sign-in was cancelled. Give it another go.',
  failed: "Google sign-in didn't finish. Please try again.",
  unconfigured: 'Google sign-in is not set up on this server yet.',
};

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="size-7" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

type Mode = 'signIn' | 'signUp';

function PasswordForm() {
  const [mode, setMode] = useState<Mode>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const attempt = useMutation({ mutationFn: () => passwordSignIn(mode, { email, password, name }) });
  const signingUp = mode === 'signUp';
  const ready = Email.safeParse(email).success && (signingUp ? Password.safeParse(password).success && name.trim() !== '' : password !== '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !attempt.isPending) attempt.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 text-left">
      <Segmented
        value={mode}
        onChange={(next) => {
          setMode(next);
          attempt.reset();
        }}
        options={[
          { value: 'signIn', label: 'Sign in' },
          { value: 'signUp', label: 'Create account' },
        ]}
      />
      {signingUp && (
        <Field label="Your name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={40} />
        </Field>
      )}
      <Field label="Email">
        <TextInput
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete={signingUp ? 'email' : 'username'}
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
        />
      </Field>
      <Field label="Password" hint={signingUp ? 'At least 8 characters.' : undefined}>
        <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signingUp ? 'new-password' : 'current-password'} />
      </Field>
      <ErrorNote error={attempt.error} />
      <Button type="submit" variant="go" size="lg" block disabled={!ready || attempt.isPending}>
        {signingUp ? 'Create account' : 'Sign in'}
      </Button>
    </form>
  );
}

export function SignInPage({ googleReady, passwordAuth }: { googleReady: boolean; passwordAuth: boolean }) {
  const problem = new URLSearchParams(window.location.search).get('signin');
  const message = problem ? PROBLEMS[problem] : googleReady || passwordAuth ? null : 'No way to sign in is set up on this server yet. See docs/google-oauth.md.';
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-6">
      <Title className="text-6xl sm:text-7xl" />
      <p className="text-center font-display text-2xl text-cream ink-outline">Host HQ</p>
      <motion.div
        className="w-full"
        initial={{ y: 40, opacity: 0, rotate: -2 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 18 }}
      >
        <Panel className="flex flex-col gap-4 p-5 text-center">
          <h2 className="text-3xl">Run your own party</h2>
          <p className="text-lg text-ink-soft">Make a room, get everyone on their phones, and run the show from the TV.</p>
          {message && (
            <p role="alert" className="rounded-2xl border-[2.5px] border-ink bg-gold px-4 py-2.5 font-semibold">
              {message}
            </p>
          )}
          {passwordAuth && <PasswordForm />}
          {passwordAuth && googleReady && (
            <div className="flex items-center gap-3 font-display text-lg text-ink-soft" aria-hidden>
              <span className="h-[3px] flex-1 rounded-full bg-ink/15" />
              or
              <span className="h-[3px] flex-1 rounded-full bg-ink/15" />
            </div>
          )}
          {googleReady && (
            <a
              href="/api/auth/google"
              className="inline-flex min-h-16 items-center justify-center gap-3 rounded-full border-[3px] border-ink bg-paper px-7 font-display text-2xl leading-none shadow-[0_6px_0_0_var(--color-ink)] transition-[box-shadow,translate] duration-75 hover:brightness-105 active:translate-y-[5px] active:shadow-[0_1px_0_0_var(--color-ink)]"
            >
              <GoogleG />
              Sign in with Google
            </a>
          )}
        </Panel>
      </motion.div>
    </div>
  );
}
