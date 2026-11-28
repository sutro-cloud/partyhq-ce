import { LANGUAGE_INFO, LANGUAGES, type Language } from '@playgiving/shared';
import { useT } from '../i18n/index.ts';
import { Field, Select } from './fields.tsx';

/**
 * Picks one of the app's languages, each by its own name. With `room`, the first option follows the room's
 * language and means `null`.
 */
export function LanguagePicker({
  value,
  onChange,
  room,
  labeled = true,
  disabled,
  className,
}: {
  value: Language | null;
  onChange: (language: Language | null) => void;
  /** The room's language: adds the "Room language" option, which picks `null`. */
  room?: Language | null;
  /** Shows the visible label; otherwise it is only the select's accessible name. */
  labeled?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const t = useT();
  const follows = room !== undefined;
  const select = (
    <Select
      value={value ?? ''}
      disabled={disabled}
      aria-label={labeled ? undefined : t.common.language.label}
      onChange={(event) => onChange(event.target.value === '' ? null : (event.target.value as Language))}
    >
      {follows && <option value="">{t.common.language.followRoom(LANGUAGE_INFO[room ?? 'en'].name)}</option>}
      {LANGUAGES.map((language) => (
        <option key={language} value={language} lang={LANGUAGE_INFO[language].locale}>
          {LANGUAGE_INFO[language].name}
        </option>
      ))}
    </Select>
  );
  return labeled ? (
    <Field label={t.common.language.label} className={className}>
      {select}
    </Field>
  ) : (
    <div className={className}>{select}</div>
  );
}
