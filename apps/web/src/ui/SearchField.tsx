import { Search, X } from 'lucide-react';
import { useT } from '../i18n/index.ts';
import { TextInput } from './fields.tsx';

/** A search box with its icon and a button that clears it. `label` names it for screen readers. */
export function SearchField({ value, onChange, label, placeholder }: { value: string; onChange: (value: string) => void; label: string; placeholder: string }) {
  const t = useT();
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
      <TextInput
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="ps-11 pe-12 [&::-webkit-search-cancel-button]:hidden"
        maxLength={80}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t.ui.clearSearch}
          className="absolute end-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft hover:bg-oat"
        >
          <X className="size-5" strokeWidth={3} />
        </button>
      )}
    </label>
  );
}
