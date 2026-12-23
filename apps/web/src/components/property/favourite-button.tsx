'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession, errorMessage } from '@/lib/session';
import { useToast, cx } from '@/components/ui';

/** Favourites are server-side per account; the set is loaded once per session and cached in module scope. */
let cache: Promise<Set<string>> | null = null;

export function FavouriteButton({ propertyId, compact }: { propertyId: string; compact?: boolean }) {
  const { status, api } = useSession();
  const toast = useToast();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== 'signed-in') {
      cache = null;
      setSaved(false);
      return;
    }
    cache ??= api.me.favourites().then((l) => new Set(l.map((p) => p.id))).catch(() => new Set<string>());
    void cache.then((s) => setSaved(s.has(propertyId)));
  }, [status, api, propertyId]);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    if (status !== 'signed-in') {
      router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    const next = !saved;
    setSaved(next);
    try {
      if (next) await api.me.addFavourite(propertyId);
      else await api.me.removeFavourite(propertyId);
      const s = await cache;
      if (next) s?.add(propertyId);
      else s?.delete(propertyId);
      toast(next ? 'Saved to your favourites' : 'Removed from favourites', 'success');
    } catch (err) {
      setSaved(!next);
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from favourites' : 'Save to favourites'}
      className={cx('inline-flex items-center gap-2 rounded-full font-semibold transition', compact ? 'size-9 justify-center bg-surface/95 shadow-sm hover:scale-105' : 'h-11 border border-line bg-surface px-4 hover:border-secondary')}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill={saved ? '#F2A65A' : 'none'} stroke={saved ? '#F2A65A' : 'currentColor'} strokeWidth="2">
        <path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.4 1 4.2 2.3h2C13.8 6 15.2 5 17.2 5c3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21Z" />
      </svg>
      {!compact && (saved ? 'Saved' : 'Save')}
    </button>
  );
}
