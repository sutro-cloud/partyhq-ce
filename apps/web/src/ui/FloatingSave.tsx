import { Save } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useT } from '../i18n/index.ts';
import { Button } from './Button.tsx';
import { ErrorNote } from './fields.tsx';

/**
 * The save button for a long form, floating above the bottom bar while there are unsaved changes, so the host sees
 * them pending wherever they have scrolled to. It submits the form named by `form`.
 */
export function FloatingSave({
  dirty,
  form,
  label,
  pending,
  disabled,
  error,
}: {
  dirty: boolean;
  form: string;
  label: string;
  pending: boolean;
  disabled: boolean;
  error?: unknown;
}) {
  const t = useT();
  return (
    <AnimatePresence>
      {dirty && (
        <motion.div
          className="pointer-events-none fixed inset-x-0 z-30 flex flex-col items-center gap-2 px-4"
          // Just above the bottom menu, which pads itself by the phone's home bar: the same padding, its 4.375rem, and a gap.
          style={{ bottom: 'calc(max(0.5rem, env(safe-area-inset-bottom)) + 4.375rem + 1.25rem)' }}
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 26 }}
        >
          <ErrorNote error={error} className="pointer-events-auto w-full max-w-md" />
          <Button type="submit" form={form} variant="go" className="pointer-events-auto" disabled={pending || disabled}>
            <Save className="size-5" strokeWidth={2.75} />
            {pending ? t.common.saving : label}
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
