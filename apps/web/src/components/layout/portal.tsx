'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useSession } from '@/lib/session';
import { cx, Skeleton } from '@/components/ui';

export interface PortalNavItem { href: string; label: string; permission?: string; exact?: boolean }

/**
 * Authenticated area shell. Hiding navigation is a convenience only — every API behind these pages enforces
 * permissions on the server.
 */
export function Portal({ title, nav, requirePermission, children }: { title: string; nav: PortalNavItem[]; requirePermission?: string | string[]; children: ReactNode }) {
  const { status, can } = useSession();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (status === 'signed-out') router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
    if (status === 'needs-registration') router.replace(`/sign-up?complete=1&next=${encodeURIComponent(path)}`);
  }, [status, router, path]);

  if (status !== 'signed-in') {
    return <div className="container-page py-12"><Skeleton className="h-10 w-64" /><Skeleton className="mt-6 h-72 w-full" /></div>;
  }
  const required = requirePermission ? (Array.isArray(requirePermission) ? requirePermission : [requirePermission]) : [];
  if (required.length && !required.some((p) => can(p))) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-3xl font-bold">You don&apos;t have access to this area</h1>
        <p className="mt-3 text-muted">If you think this is a mistake, contact your agency administrator or support.</p>
        <Link href="/account" className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Go to my account</Link>
      </div>
    );
  }
  const items = nav.filter((n) => !n.permission || can(n.permission));
  return (
    <div className="container-page grid grid-cols-1 gap-8 py-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="min-w-0">
        <p className="eyebrow mb-3 hidden lg:block">{title}</p>
        <nav aria-label={title} className="-mx-1 flex gap-1 overflow-x-auto lg:sticky lg:top-24 lg:flex-col">
          {items.map((n) => {
            const active = n.exact ? path === n.href : path === n.href || path.startsWith(`${n.href}/`);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined} className={cx('whitespace-nowrap rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition', active ? 'bg-primary text-on-primary' : 'hover:bg-mint/60')}>
                {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Uniform loading / error / empty handling for portal lists. */
export function DataState<T>({ state, empty, children, skeleton = 3 }: { state: { data: T | null; error: string | null; loading: boolean; reload: () => void }; empty?: (d: T) => ReactNode | null; children: (d: T) => ReactNode; skeleton?: number }) {
  if (state.loading && state.data == null) return <div className="space-y-3">{Array.from({ length: skeleton }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  if (state.error) {
    return (
      <div role="alert" className="card flex items-center justify-between gap-4 border-danger/40 p-5">
        <p className="text-danger">{state.error}</p>
        <button onClick={state.reload} className="rounded-full border border-line px-4 py-1.5 text-sm font-semibold">Retry</button>
      </div>
    );
  }
  if (state.data == null) return null;
  const e = empty?.(state.data);
  return <>{e ?? children(state.data)}</>;
}
