import { LANGUAGE_INFO, LANGUAGES, Language } from '@playgiving/shared';
import { Globe } from 'lucide-react';
import { rememberPickedLanguage } from './device.ts';
import { setLanguage, useI18n } from './store.ts';

/** Each language by its own name, so anyone can find theirs. The choice is kept on this device. */
export function LanguagePicker() {
  const { language, t } = useI18n();
  return (
    <label className="relative inline-flex items-center">
      <Globe className="pointer-events-none absolute start-3 size-4" aria-hidden />
      <select
        value={language}
        aria-label={t.common.language}
        title={t.common.language}
        onChange={(e) => {
          const next = Language.parse(e.target.value);
          rememberPickedLanguage(next);
          void setLanguage(next);
        }}
        className="h-11 max-w-44 appearance-none rounded-full border-[2.5px] border-ink bg-paper ps-9 pe-4 text-sm font-semibold text-ink"
      >
        {LANGUAGES.map((code) => (
          <option key={code} value={code} lang={LANGUAGE_INFO[code].locale}>
            {LANGUAGE_INFO[code].name}
          </option>
        ))}
      </select>
    </label>
  );
}
