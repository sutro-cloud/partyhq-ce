import { Flag, Gamepad2, Radio, Settings, Users, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useRemotePresence } from '../../api/live.ts';
import { cn } from '../../ui/cn.ts';

const LINKS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/admin', label: 'Remote', icon: Radio, end: true },
  { to: '/admin/players', label: 'Players', icon: Users },
  { to: '/admin/teams', label: 'Teams', icon: Flag },
  { to: '/admin/games', label: 'Games', icon: Gamepad2 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  // Any host page, the remote or the editors, means the host is here running the show.
  useRemotePresence();
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Host">
        <ul className="mx-auto grid max-w-2xl grid-cols-5 gap-1.5 sm:gap-2">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl border-[2.5px] border-ink font-display text-sm leading-none shadow-hard-sm',
                    'sm:min-h-12 sm:flex-row sm:gap-1.5 sm:rounded-full sm:text-lg',
                    isActive ? 'bg-ink text-cream' : 'bg-cream',
                  )
                }
              >
                <Icon className="size-5" strokeWidth={2.6} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet />
    </div>
  );
}
