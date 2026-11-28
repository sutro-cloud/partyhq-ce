import { Flag, Gamepad2, Radio, Settings, Users, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useRemotePresence } from '../../api/live.ts';
import { useT } from '../../i18n/index.ts';
import { cn } from '../../ui/cn.ts';

const LINKS: { to: string; label: 'remote' | 'players' | 'teams' | 'games' | 'settings'; icon: LucideIcon; end?: boolean }[] = [ // i18n-ignore: a catalog key
  { to: '/admin', label: 'remote', icon: Radio, end: true }, // i18n-ignore: a catalog key
  { to: '/admin/players', label: 'players', icon: Users }, // i18n-ignore: a catalog key
  { to: '/admin/teams', label: 'teams', icon: Flag }, // i18n-ignore: a catalog key
  { to: '/admin/games', label: 'games', icon: Gamepad2 }, // i18n-ignore: a catalog key
  { to: '/admin/settings', label: 'settings', icon: Settings }, // i18n-ignore: a catalog key
];

export function AdminLayout() {
  const t = useT();
  // Any host page, the remote or the editors, means the host is here running the show.
  useRemotePresence();
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={t.shell.hostNav.label}>
        <ul className="mx-auto grid max-w-2xl grid-cols-5 gap-1 sm:gap-2">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    // Five tabs share a phone's width, so their words stay short and small there (shell.hostNav says so to translators).
                    'flex min-h-13 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-ink font-display text-xs leading-none shadow-hard-sm',
                    'sm:min-h-12 sm:flex-row sm:gap-1.5 sm:rounded-full sm:border-[2.5px] sm:text-lg',
                    isActive ? 'bg-ink text-cream' : 'bg-cream',
                  )
                }
              >
                <Icon className="size-5 shrink-0" strokeWidth={2.6} />
                <span className="max-w-full whitespace-nowrap">{t.shell.hostNav[label]}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet />
    </div>
  );
}
