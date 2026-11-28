import { DEFAULT_SETTINGS, REACTION_KEYS, REACTION_TEXT_MAX, REACTIONS, type ReactionKind } from '@playgiving/shared';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useApi, useSettings } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { useT } from '../i18n/index.ts';
import { ErrorNote, TextInput } from '../ui/fields.tsx';
import { Panel, SectionTitle } from '../ui/Panel.tsx';

/** A phone's way onto the TV: tap a reaction and your character pops up there to act it out. */
export function ReactionBar() {
  const t = useT();
  const react = useApi('react');
  const faces = useSelf().reactionFaces;
  const cooldownMs = (useSettings().data?.reactionCooldownSec ?? DEFAULT_SETTINGS.reactionCooldownSec) * 1000;
  const [text, setText] = useState('');
  const [cooldown, setCooldown] = useState<{ from: number; until: number } | null>(null);
  const [now, setNow] = useState(Date.now);
  const cooling = cooldown !== null && cooldown.until > now;

  useEffect(() => {
    if (!cooldown) return;
    const tick = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= cooldown.until) setCooldown(null);
    }, 250);
    return () => clearInterval(tick);
  }, [cooldown]);

  const send = (kind: ReactionKind) => {
    const words = text.trim();
    react.mutate(
      { body: { kind, ...(words ? { text: words } : {}) } },
      {
        onSuccess: () => {
          setText('');
          const from = Date.now();
          setNow(from);
          if (cooldownMs > 0) setCooldown({ from, until: from + cooldownMs });
        },
      },
    );
  };

  return (
    <section className="flex flex-col gap-2" data-tour="reactions">
      <SectionTitle>{t.reactionBar.title}</SectionTitle>
      <Panel className="flex flex-col gap-2.5 p-3">
        <div className="grid grid-cols-3 gap-2">
          {REACTION_KEYS.map((kind) => (
            <motion.button
              key={kind}
              data-tour-reaction={kind}
              type="button"
              whileTap={{ scale: 0.88, rotate: -6 }}
              disabled={cooling || react.isPending}
              onClick={() => send(kind)}
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl py-1 border-[3px] border-ink bg-paper shadow-hard-sm active:translate-y-[2px] active:shadow-none disabled:opacity-45"
            >
              {faces[kind] ? (
                <span className="relative" aria-hidden>
                  <img src={faces[kind]} alt="" className="size-10 rounded-full border-2 border-ink object-cover" />
                  <span className="absolute -end-1.5 -bottom-1 text-lg leading-none">{REACTIONS[kind].emoji}</span>
                </span>
              ) : (
                <span className="text-[1.75rem] leading-none" aria-hidden>
                  {REACTIONS[kind].emoji}
                </span>
              )}
              <span className="font-display text-sm leading-none">{t.reactions[kind].label}</span>
            </motion.button>
          ))}
        </div>
        <TextInput
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={REACTION_TEXT_MAX}
          placeholder={t.reactionBar.shoutPlaceholder}
          aria-label={t.reactionBar.shoutLabel}
          data-tour="shout"
          className="h-11"
        />
        {cooling && (
          <div className="flex items-center gap-2.5" role="status">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-ink bg-oat">
              <motion.div
                key={cooldown.from}
                className="h-full bg-pumpkin"
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: (cooldown.until - cooldown.from) / 1000, ease: 'linear' }}
              />
            </div>
            <span className="w-28 text-end text-sm font-semibold text-ink-soft">{t.reactionBar.readyIn(Math.ceil((cooldown.until - now) / 1000))}</span>
          </div>
        )}
        <ErrorNote error={react.error} />
      </Panel>
    </section>
  );
}
