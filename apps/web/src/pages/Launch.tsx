import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { launch } from '../api/session.ts';
import { LinkButton } from '../ui/Button.tsx';
import { ErrorNote } from '../ui/fields.tsx';
import { Loading } from '../ui/misc.tsx';
import { Panel } from '../ui/Panel.tsx';

/**
 * Where the admin site's "Open room" sends a browser: `/launch?to=tv#<pass>`. The pass is spent
 * once and wiped from the address bar, so a reload or a shared link cannot reuse it.
 */
export function LaunchPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<unknown>(null);
  // React runs effects twice in dev; the pass only works once.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = window.location.hash.slice(1);
    const to = new URLSearchParams(window.location.search).get('to') === 'tv' ? '/tv' : '/';
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) {
      setError(new Error('This link is missing its pass. Open the room again from the admin site.'));
      return;
    }
    launch(token).then(
      () => navigate(to, { replace: true }),
      (failure: unknown) => setError(failure),
    );
  }, [navigate]);

  if (!error) return <Loading label="Opening your room…" />;
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6">
      <Panel className="flex w-full flex-col gap-3">
        <ErrorNote error={error} />
        <LinkButton to="/login" replace block>
          Log in with a PIN instead
        </LinkButton>
      </Panel>
    </div>
  );
}
