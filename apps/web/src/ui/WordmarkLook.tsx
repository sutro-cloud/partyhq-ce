import type { CSSProperties } from 'react';
import { cn } from './cn.ts';
import type { ThemeLook } from './looks.ts';

/** The title in wobbling letters, with the look's mascot. Font size comes from the caller's className. */
export function WordmarkLook({ look, mascot = true, className }: { look: ThemeLook; mascot?: boolean; className?: string }) {
  const { letters, title: text } = look;
  let letterIndex = 0;
  return (
    <h1 className={cn('flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-0 ink-outline', className)} aria-label={text}>
      {mascot && <img src={look.logo} alt="" draggable={false} className="h-[1.5em] w-[1.5em] animate-float object-contain drop-shadow-[0_0.06em_0_#2a1438] select-none" />}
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
