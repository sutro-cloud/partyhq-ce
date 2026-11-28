import { Crown, Gamepad2, House, LogOut, Trophy, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { NavLink, Outlet } from 'react-router';
import { useMe } from '../api/queries.ts';
import { logout } from '../api/session.ts';
import { useT } from '../i18n/index.ts';
import { useConfirm } from '../ui/Confirm.tsx';
import { cn } from '../ui/cn.ts';

type Tab = { to: string; label: 'home' | 'games' | 'scores' | 'host'; icon: LucideIcon; end?: boolean }; // i18n-ignore: a catalog key

const TABS: Tab[] = [
  { to: '/', label: 'home', icon: House, end: true }, // i18n-ignore: a catalog key
  { to: '/games', label: 'games', icon: Gamepad2 }, // i18n-ignore: a catalog key
  { to: '/leaderboard', label: 'scores', icon: Trophy }, // i18n-ignore: a catalog key
];
const HOST_TAB: Tab = { to: '/admin', label: 'host', icon: Crown }; // i18n-ignore: a catalog key

export function PhoneShell() {
  const t = useT();
  const isAdmin = useMe().data?.role === 'admin';
  const tabs = isAdmin ? [...TABS, HOST_TAB] : TABS;
  const [confirmSheet, ask] = useConfirm();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col">
      <main className="flex-1 px-4 pt-4 pb-28">
        <Outlet />
      </main>
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 safe-bottom" aria-label={t.shell.mainNav} data-tour="main-nav">
        <ul className="pointer-events-auto mx-auto flex max-w-md items-stretch gap-1 rounded-full border-[3px] border-ink bg-cream p-1.5 shadow-hard">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-[1.1rem] px-1.5 font-display text-sm leading-none"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="tab-pill"
                        className="absolute inset-0 rounded-[1.1rem] border-[2.5px] border-ink bg-pumpkin"
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                      />
                    )}
                    <Icon className={cn('relative size-6', !isActive && 'text-ink-soft')} strokeWidth={2.6} />
                    <span className={cn('relative whitespace-nowrap', !isActive && 'text-ink-soft')}>{t.shell.tabs[label]}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="shrink-0">
            <button
              type="button"
              onClick={() =>
                ask({
                  title: t.shell.logOutConfirm.title,
                  body: t.shell.logOutConfirm.body,
                  confirm: t.shell.logOutConfirm.confirm,
                  variant: 'danger',
                  onConfirm: () => void logout(),
                })
              }
              className="flex min-h-13 min-w-14 flex-col items-center justify-center gap-0.5 rounded-full px-1 font-display text-sm leading-none text-ink-soft"
            >
              <LogOut className="size-6" strokeWidth={2.6} />
              <span className="whitespace-nowrap">{t.shell.tabs.logOut}</span>
            </button>
          </li>
        </ul>
      </nav>
      {confirmSheet}
    </div>
  );
}
