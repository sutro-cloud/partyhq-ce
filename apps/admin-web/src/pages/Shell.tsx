import type { Account } from '@playgiving/shared';
import { Button } from '@web/ui/Button.tsx';
import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { signOut } from '../api.ts';
import { LOOK } from '../brand.tsx';
import { LanguagePicker, useT } from '../i18n/index.ts';

export function Shell({ account, children }: { account: Account; children: ReactNode }) {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-5 px-4 pt-4 pb-10">
      <header className="flex items-center gap-3">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <img src={LOOK.logo} alt="" className="size-12 shrink-0 animate-float" />
          <span className="truncate font-display text-2xl leading-none text-cream ink-outline sm:text-3xl">{LOOK.title}</span>
          <span className="hidden rounded-full border-[2.5px] border-ink bg-gold px-2.5 py-1 font-display text-sm leading-none sm:inline">{t.common.hostHq}</span>
        </Link>
        <div className="ms-auto flex items-center gap-2">
          <LanguagePicker />
          <span className="hidden items-center gap-2 rounded-full border-[2.5px] border-ink bg-paper py-1 pe-3 ps-1 text-sm font-semibold sm:flex" title={account.email}>
            {account.pictureUrl ? (
              <img src={account.pictureUrl} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full border-2 border-ink" />
            ) : (
              <span className="flex size-8 items-center justify-center rounded-full border-2 border-ink bg-pumpkin font-display">{(account.name ?? account.email).slice(0, 1).toUpperCase()}</span>
            )}
            <span className="max-w-40 truncate">{account.name ?? account.email}</span>
          </span>
          <Button variant="plain" size="icon" aria-label={t.shell.signOut} title={t.shell.signOut} onClick={() => void signOut()}>
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>
      <main className="flex flex-col gap-5">{children}</main>
    </div>
  );
}
