import { useT, type Catalog } from '../../i18n/index.ts';
import { SectionNav } from '../../ui/SectionNav.tsx';

export { SECTION_SCROLL } from '../../ui/SectionNav.tsx';

/** The Settings sections, in page order; each section's element has the matching `id`. */
export const SETTINGS_SECTIONS = ['theme', 'language', 'party', 'points', 'joining', 'songs', 'photos', 'reset'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export const sectionId = (section: SettingsSection) => `settings-${section}`;

const title = (t: Catalog, section: SettingsSection): string =>
  ({
    theme: t.settings.themeTitle,
    language: t.settings.languageTitle,
    party: t.settings.partyTitle,
    points: t.settings.pointsTitle,
    joining: t.settings.joiningTitle,
    songs: t.settings.songsTitle,
    photos: t.settings.photosTitle,
    reset: t.settings.resetTitle,
  })[section];

export function SettingsNav() {
  const t = useT();
  return <SectionNav sections={SETTINGS_SECTIONS.map((section) => ({ id: sectionId(section), title: title(t, section) }))} />;
}
