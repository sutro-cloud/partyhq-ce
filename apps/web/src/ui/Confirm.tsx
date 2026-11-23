import { useState, type ReactNode } from 'react';
import { Button } from './Button.tsx';
import { Sheet } from './Sheet.tsx';

type Ask = { title: string; body: ReactNode; confirm: string; variant?: 'go' | 'gold' | 'danger' | 'primary'; onConfirm: () => void };

/**
 * One confirmation sheet per screen: `ask(...)` opens it, and only the confirm button runs the
 * action. Returns the sheet to render and the function to open it.
 */
export function useConfirm(): [ReactNode, (ask: Ask) => void] {
  const [pending, setPending] = useState<Ask | null>(null);
  const close = () => setPending(null);
  const sheet = (
    <Sheet open={pending !== null} onClose={close} title={pending?.title ?? ''}>
      {pending && (
        <div className="flex flex-col gap-4">
          <div className="text-lg font-semibold text-ink-soft">{pending.body}</div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="plain" onClick={close}>
              Cancel
            </Button>
            <Button
              variant={pending.variant ?? 'go'}
              onClick={() => {
                pending.onConfirm();
                close();
              }}
            >
              {pending.confirm}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
  return [sheet, setPending];
}
