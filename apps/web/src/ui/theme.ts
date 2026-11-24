import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { entityQueries } from '../api/queries.ts';
import { DEFAULT_TITLE, THANKSGIVING, XMAS, type ThemeLook } from './looks.ts';

/** The look every screen should wear right now. A custom theme that has not been drawn yet falls back to Thanksgiving. */
export function useThemeLook(): ThemeLook {
  const theme = useQuery(entityQueries.theme).data;
  return useMemo(() => {
    const title = theme?.title ?? DEFAULT_TITLE;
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
  }, [theme]);
}
