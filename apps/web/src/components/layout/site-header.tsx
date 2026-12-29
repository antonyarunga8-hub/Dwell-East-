'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '@/lib/session';
import { cx } from '@/components/ui';

const NAV = [
  { href: '/properties/for-rent', label: 'Rent' },
  { href: '/properties/for-sale', label: 'Buy' },
  { href: '/neighbourhoods', label: 'Neighbourhoods' },
  { href: '/guides', label: 'Guides' },
  { href: '/for-agents', label: 'For agents' },
];

export function SiteHeader({ extraLinks = [] }: { extraLinks?: { label: string; href: string }[] }) {
  const { status, me, can } = useSession();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const links = [...NAV, ...extraLinks];
  // One link per workspace the person can really use. Admins reach everything, so they see all of them in the menu.
  const workspaces = [
    ...(can('property:moderate') || (can('cms:edit') && !can('marketing:work')) ? [{ href: '/admin', label: 'Admin' }] : []),
    ...(can('sourcing:work') ? [{ href: '/sourcing', label: 'Sourcing' }] : []),
    ...(can('marketing:work') ? [{ href: '/marketing', label: 'Marketing' }] : []),
    ...(can('lead:read:own') ? [{ href: '/agent', label: 'Workspace' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight text-primary">
          <span className="grid size-8 place-items-center rounded-[10px] bg-primary text-sm text-on-primary" aria-hidden>DE</span>
          Dwell East<span className="sr-only"> home</span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {links.map((n) => (
            <Link key={n.href} href={n.href} className={cx('rounded-full px-3.5 py-2 text-[15px] font-medium transition hover:bg-mint/60', path.startsWith(n.href) && 'bg-mint/70 text-primary-dark')}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {workspaces.length === 1 && <Link href={workspaces[0]!.href} className="rounded-full px-3.5 py-2 text-[15px] font-semibold text-secondary hover:bg-mint/60">{workspaces[0]!.label}</Link>}
          {workspaces.length > 1 && (
            <details key={path} className="relative">
              <summary className="cursor-pointer list-none rounded-full px-3.5 py-2 text-[15px] font-semibold text-secondary hover:bg-mint/60">Workspaces ▾</summary>
              <ul className="card absolute right-0 mt-2 w-48 p-2 shadow-lg">{workspaces.map((w) => <li key={w.href}><Link href={w.href} className="block rounded-xl px-3 py-2 font-medium hover:bg-mint/60">{w.label}</Link></li>)}</ul>
            </details>
          )}
          {status === 'signed-in' ? (
            <Link href="/account" className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3.5 text-sm font-semibold hover:border-secondary">
              <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent-ink">{me?.profile.displayName.slice(0, 1).toUpperCase()}</span>
              Account
            </Link>
          ) : status === 'needs-registration' ? (
            <Link href="/sign-up?complete=1" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-[#202D2A]">Finish sign-up</Link>
          ) : (
            <>
              <Link href="/sign-in" className="rounded-full px-4 py-2 text-[15px] font-semibold hover:bg-mint/60">Sign in</Link>
              <Link href="/sign-up" className="rounded-full bg-primary px-4 py-2 text-[15px] font-semibold text-on-primary hover:bg-primary-dark">Join</Link>
            </>
          )}
        </div>
        <button className="rounded-full p-2 lg:hidden" aria-expanded={open} aria-controls="mobile-nav" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d={open ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="animate-rise border-t border-line bg-bg px-5 pb-5 pt-2 lg:hidden">
          {[...links, ...workspaces, status === 'signed-in' ? { href: '/account', label: 'Account' } : { href: '/sign-in', label: 'Sign in' }].map((n) => (
            <Link key={n.href} href={n.href} className="block border-b border-line/60 py-3 text-lg font-medium">{n.label}</Link>
          ))}
        </nav>
      )}
    </header>
  );
}
