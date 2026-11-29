import { EmojiPicker } from 'frimousse';
import { useT } from '../i18n/index.ts';
import { cn } from './cn.ts';

/** Served from our own origin (public/emojibase), so the picker works when the party has no internet. */
const EMOJIBASE_URL = `${import.meta.env.BASE_URL}emojibase`;

/** Frimousse's unstyled picker, dressed in the app's look: search, then every emoji by category. */
export default function EmojiPickerPanel({ value, onPick }: { value: string; onPick: (emoji: string) => void }) {
  const t = useT();
  return (
    <EmojiPicker.Root className="flex flex-col gap-2" columns={8} emojibaseUrl={EMOJIBASE_URL} onEmojiSelect={({ emoji }) => onPick(emoji)}>
      <EmojiPicker.Search
        autoFocus
        placeholder={t.ui.emoji.searchPlaceholder}
        className="min-h-12 w-full rounded-2xl border-[3px] border-ink bg-paper px-4 text-lg font-semibold placeholder:text-ink-soft/60 focus:outline-none focus-visible:ring-4 focus-visible:ring-gold"
      />
      <EmojiPicker.Viewport className="relative h-[min(22rem,50dvh)] overflow-y-auto rounded-2xl border-[3px] border-ink bg-paper">
        <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center font-display text-lg text-ink-soft">
          {t.ui.emoji.loading}
        </EmojiPicker.Loading>
        <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center px-4 text-center font-display text-lg text-ink-soft">
          {({ search }) => <>{t.ui.emoji.noMatch(search)}</>}
        </EmojiPicker.Empty>
        <EmojiPicker.List
          className="pb-2 select-none"
          components={{
            CategoryHeader: ({ category, ...props }) => (
              <div {...props} className="bg-paper px-3 pt-3 pb-1 font-display text-base leading-none text-ink-soft">
                {category.label}
              </div>
            ),
            Row: ({ children, ...props }) => (
              <div {...props} className="grid grid-cols-8 justify-items-center px-1.5">
                {children}
              </div>
            ),
            Emoji: ({ emoji, ...props }) => (
              <button
                {...props}
                className={cn(
                  'flex size-10 items-center justify-center rounded-xl text-[1.7rem] leading-none',
                  emoji.emoji === value ? 'bg-gold ring-[2.5px] ring-ink' : emoji.isActive && 'bg-oat',
                )}
              >
                {emoji.emoji}
              </button>
            ),
          }}
        />
      </EmojiPicker.Viewport>
      <EmojiPicker.ActiveEmoji>
        {({ emoji }) => (
          <p className="h-6 truncate ps-1 text-sm font-semibold text-ink-soft">{emoji ? `${emoji.emoji} ${emoji.label}` : t.ui.emoji.tapToPick}</p>
        )}
      </EmojiPicker.ActiveEmoji>
    </EmojiPicker.Root>
  );
}
