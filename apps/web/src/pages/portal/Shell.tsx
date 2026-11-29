import type { Account } from '@playgiving/shared';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';
import { KeyRound, LayoutGrid, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { signOut } from './api.ts';
import { LOOK, PortalLanguagePicker } from './brand.tsx';
import { useT } from '../../i18n/index.ts';

const tab = ({ isActive }: { isActive: boolean }) =>
  cn('inline-flex min-h-11 items-center gap-1.5 rounded-full border-[2.5px] border-ink px-3.5 font-display text-lg shadow-hard-sm', isActive ? 'bg-gold' : 'bg-paper');

export function Shell({ account, children }: { account: Account; children: ReactNode }) {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-5 px-4 pt-4 pb-10">
      <header className="flex flex-wrap items-center gap-3">
        <Link to="/admin" className="flex min-w-0 items-center gap-2">
          <img src={LOOK.logo} alt="" className="size-12 shrink-0 animate-float object-contain" />
          <span className="truncate font-display text-2xl leading-none text-cream ink-outline sm:text-3xl">{LOOK.title}</span>
          <span className="hidden rounded-full border-[2.5px] border-ink bg-gold px-2.5 py-1 font-display text-sm leading-none sm:inline">{t.portal.common.hostHq}</span>
        </Link>
        <div className="ms-auto flex items-center gap-2">
          <PortalLanguagePicker />
          <span className="hidden items-center gap-2 rounded-full border-[2.5px] border-ink bg-paper py-1 pe-3 ps-1 text-sm font-semibold sm:flex" title={account.username}>
            <span className="flex size-8 items-center justify-center rounded-full border-2 border-ink bg-pumpkin font-display">{account.name.slice(0, 1).toUpperCase()}</span>
            <span className="max-w-40 truncate">{account.name}</span>
          </span>
          <Button variant="plain" size="icon" aria-label={t.portal.shell.signOut} title={t.portal.shell.signOut} onClick={() => void signOut()}>
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>
      <nav className="flex gap-2">
        <NavLink to="/admin" end className={tab}>
          <LayoutGrid className="size-5" /> {t.portal.shell.rooms}
        </NavLink>
        <NavLink to="/admin/ai" className={tab}>
          <KeyRound className="size-5" /> {t.portal.shell.aiKeys}
        </NavLink>
      </nav>
      <main className="flex flex-col gap-5">{children}</main>
    </div>
  );
}
