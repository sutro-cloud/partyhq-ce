import { SETTINGS_TRANSLATED_FIELDS, localized } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { entityQueries, useMe } from '../api/queries.ts';
import { useI18n } from '../i18n/store.ts';
import { DEFAULT_TITLE, THANKSGIVING, XMAS, type ThemeLook } from './looks.ts';

/** The look every screen should wear right now. A custom theme that has not been drawn yet falls back to Thanksgiving. */
export function useThemeLook(): ThemeLook {
  const theme = useQuery(entityQueries.theme).data;
  // Signed in, the title can be in the reader's language; the public theme (the login screen) has only the host's own words.
  const settings = useQuery({ ...entityQueries.settings, enabled: Boolean(useMe().data) }).data;
  const { language } = useI18n();
  const translated = settings && theme?.title === settings.eventTitle ? localized(settings, SETTINGS_TRANSLATED_FIELDS, language, settings.language).eventTitle : null;
  return useMemo(() => {
    const title = translated ?? theme?.title ?? DEFAULT_TITLE;
    if (theme?.active === 'custom' && theme.custom.palette && theme.custom.logoUrl) {
      const { palette, logoUrl } = theme.custom;
      return {
        kind: 'custom',
        palette,
        letters: [palette.highlight, '#fff5e1', palette.primary, palette.pop, palette.fresh],
        logo: logoUrl,
        particles: 'sparkles',
        favicon: logoUrl,
        title,
      } satisfies ThemeLook;
    }
    return { ...(theme?.active === 'xmas' ? XMAS : THANKSGIVING), title };
  }, [theme, translated]);
}
