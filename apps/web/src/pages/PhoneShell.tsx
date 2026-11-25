import { Crown, Gamepad2, House, LogOut, Trophy, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { NavLink, Outlet } from 'react-router';
import { useMe } from '../api/queries.ts';
import { logout } from '../api/session.ts';
import { useConfirm } from '../ui/Confirm.tsx';
import { cn } from '../ui/cn.ts';

type Tab = { to: string; label: string; icon: LucideIcon; end?: boolean };

const TABS: Tab[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/games', label: 'Games', icon: Gamepad2 },
  { to: '/leaderboard', label: 'Scores', icon: Trophy },
];
const HOST_TAB: Tab = { to: '/admin', label: 'Host', icon: Crown };

export function PhoneShell() {
  const isAdmin = useMe().data?.role === 'admin';
  const tabs = isAdmin ? [...TABS, HOST_TAB] : TABS;
  const [confirmSheet, ask] = useConfirm();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col">
      <main className="flex-1 px-4 pt-4 pb-28">
        <Outlet />
      </main>
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 safe-bottom" aria-label="Main">
        <ul className="pointer-events-auto mx-auto flex max-w-md items-stretch gap-1 rounded-full border-[3px] border-ink bg-cream p-1.5 shadow-hard">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-full font-display text-sm leading-none"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="tab-pill"
                        className="absolute inset-0 rounded-full border-[2.5px] border-ink bg-pumpkin"
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                      />
                    )}
                    <Icon className={cn('relative size-6', !isActive && 'text-ink-soft')} strokeWidth={2.6} />
                    <span className={cn('relative', !isActive && 'text-ink-soft')}>{label}</span>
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
                  title: 'Log out?',
                  body: "You'll need your username and PIN to get back in.",
                  confirm: 'Log out',
                  variant: 'danger',
                  onConfirm: () => void logout(),
                })
              }
              className="flex min-h-13 w-14 flex-col items-center justify-center gap-0.5 rounded-full font-display text-sm leading-none text-ink-soft"
            >
              <LogOut className="size-6" strokeWidth={2.6} />
              Log out
            </button>
          </li>
        </ul>
      </nav>
      {confirmSheet}
    </div>
  );
}
