'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { SearchSuggestion } from '@dwell-east/contracts';
import { useSession } from '@/lib/session';
import { cx } from '@/components/ui';

/** Hero/search-page search with debounced suggestions (locations + listings), keyboard navigation and rent/buy toggle. */
export function SearchBar({ initialQuery = '', initialType = 'RENT', large }: { initialQuery?: string; initialType?: 'RENT' | 'SALE'; large?: boolean }) {
  const { api } = useSession();
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [type, setType] = useState<'RENT' | 'SALE'>(initialType);
  const [items, setItems] = useState<SearchSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) {
      setItems([]);
      return;
    }
    timer.current = setTimeout(() => {
      api.properties.suggestions(q).then(setItems).catch(() => setItems([]));
    }, 180);
    return () => clearTimeout(timer.current);
  }, [q, api]);

  function go(s?: SearchSuggestion) {
    setOpen(false);
    if (s) {
      router.push(s.kind === 'location' ? `${s.href}&listingType=${type}` : s.href);
      return;
    }
    const params = new URLSearchParams({ listingType: type });
    if (q.trim()) params.set('q', q.trim());
    router.push(`/properties?${params}`);
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(active >= 0 ? items[active] : undefined);
      }}
      className={cx('relative w-full rounded-[22px] border border-line bg-surface p-2 shadow-[var(--shadow-soft)]', large && 'md:p-2.5')}
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex shrink-0 rounded-full bg-bg p-1" role="radiogroup" aria-label="Rent or buy">
          {(['RENT', 'SALE'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)} className={cx('rounded-full px-4 py-2 text-sm font-semibold transition', type === t ? 'bg-primary text-on-primary' : 'text-muted hover:text-ink')}>
              {t === 'RENT' ? 'Rent' : 'Buy'}
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <label htmlFor={`${listId}-input`} className="sr-only">Neighbourhood, estate or property</label>
          <input
            id={`${listId}-input`}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder="Try Kilimani, Westlands or an estate name"
            autoComplete="off"
            role="combobox"
            aria-expanded={open && items.length > 0}
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            className={cx('w-full bg-transparent px-3 outline-none placeholder:text-muted', large ? 'h-12 text-lg' : 'h-11')}
          />
          {open && items.length > 0 && (
            <ul id={listId} role="listbox" className="animate-rise absolute inset-x-0 top-full z-30 mt-3 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-xl">
              {items.map((s, i) => (
                <li key={`${s.kind}-${s.href}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(s)} className={cx('flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-mint/40', i === active && 'bg-mint/50')}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bg text-sm" aria-hidden>{s.kind === 'location' ? '⌖' : '⌂'}</span>
                    <span>
                      <span className="block font-medium">{s.label}</span>
                      {s.sublabel && <span className="block text-sm text-muted">{s.sublabel}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="submit" className={cx('shrink-0 rounded-full bg-accent font-semibold text-[#202D2A] transition hover:brightness-95', large ? 'h-12 px-7 text-base' : 'h-11 px-6')}>Search</button>
      </div>
    </form>
  );
}
