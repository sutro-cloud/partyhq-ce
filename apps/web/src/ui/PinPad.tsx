import { Delete } from 'lucide-react';
import { motion } from 'motion/react';
import { useT } from '../i18n/index.ts';
import { cn } from './cn.ts';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const PIN_MAX = 6;

const keyClass =
  'flex h-[clamp(2.75rem,7dvh,4rem)] short:h-10 items-center justify-center rounded-2xl border-[3px] border-ink bg-paper font-display text-3xl text-ink shadow-hard-sm ' +
  'transition-[box-shadow,translate] duration-75 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--color-ink)]';

/**
 * The PIN field is a real input so keyboards and password managers work;
 * inputMode="none" keeps the phone keyboard down so the chunky pad is what people tap.
 */
export function PinPad({
  value,
  onChange,
  name = 'pin',
  autoComplete = 'current-password',
}: {
  value: string;
  onChange: (pin: string) => void;
  name?: string;
  autoComplete?: string;
}) {
  const t = useT();
  const push = (digit: string) => onChange((value + digit).slice(0, PIN_MAX));
  return (
    <div className="flex flex-col gap-2.5 short:gap-2">
      <div className="relative">
        <input
          name={name}
          type="password"
          inputMode="none"
          autoComplete={autoComplete}
          aria-label={t.ui.pin}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
          className="peer absolute inset-0 size-full cursor-pointer rounded-2xl opacity-0"
        />
        <div
          className="flex h-[clamp(2.75rem,7dvh,4rem)] short:h-10 items-center justify-center gap-3 rounded-2xl border-[3px] border-ink bg-paper peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink peer-focus-visible:ring-7 peer-focus-visible:ring-white"
          aria-hidden
        >
          {Array.from({ length: PIN_MAX }, (_, i) => (
            <motion.span
              key={i}
              animate={{ scale: i < value.length ? 1 : 0.55 }}
              transition={{ type: 'spring', stiffness: 600, damping: 14 }}
              className={cn(
                'size-5 rounded-full border-[2.5px] border-ink',
                i < value.length ? 'bg-pumpkin' : 'bg-oat',
                i >= 4 && i >= value.length && 'opacity-40',
              )}
            />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2.5 short:gap-2">
        {KEYS.map((digit) => (
          <motion.button key={digit} type="button" whileTap={{ scale: 0.92 }} className={keyClass} data-tour-key={digit} onClick={() => push(digit)}>
            {digit}
          </motion.button>
        ))}
        <motion.button type="button" whileTap={{ scale: 0.92 }} className={cn(keyClass, 'bg-oat text-xl')} onClick={() => onChange('')}>
          {t.ui.clearPin}
        </motion.button>
        <motion.button type="button" whileTap={{ scale: 0.92 }} className={keyClass} data-tour-key="0" onClick={() => push('0')}>
          0
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          className={cn(keyClass, 'bg-oat')}
          onClick={() => onChange(value.slice(0, -1))}
          aria-label={t.ui.deleteLastDigit}
        >
          <Delete className="size-7" />
        </motion.button>
      </div>
    </div>
  );
}
