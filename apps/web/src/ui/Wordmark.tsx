import type { CSSProperties } from 'react';
import { cn } from './cn.ts';
import { useThemeLook } from './theme.ts';

/** The theme's mascot: the turkey, the mean Santa, or the custom theme's logo. */
export function Mascot({ className }: { className?: string }) {
  return <img src={useThemeLook().logo} alt="" draggable={false} className={cn('object-contain select-none', className)} />;
}

/** Font size comes from the caller's className, so one wordmark serves the phone header and the TV. */
/** Shows the event title from Settings, on every screen including the login screen and the TV before it signs in. */
export function Wordmark({ mascot = true, className }: { mascot?: boolean; className?: string }) {
  const { letters, title: text } = useThemeLook();
  let letterIndex = 0;
  return (
    <h1 className={cn('flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-0 ink-outline', className)} aria-label={text}>
      {mascot && <Mascot className="h-[1.5em] w-[1.5em] animate-float drop-shadow-[0_0.06em_0_#2a1438]" />}
      {text.split(' ').map((word, w) => (
        <span key={w} className="inline-flex whitespace-nowrap" aria-hidden>
          {[...word].map((letter) => {
            const i = letterIndex++;
            const tilt = i % 2 === 0 ? -5 : 5;
            return (
              <span
                key={i}
                className="inline-block animate-wobble"
                style={
                  {
                    color: letters[i % letters.length],
                    animationDelay: `${(i % 7) * -0.37}s`,
                    '--wobble-from': `${tilt}deg`,
                    '--wobble-to': `${-tilt}deg`,
                  } as CSSProperties
                }
              >
                {letter}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}
