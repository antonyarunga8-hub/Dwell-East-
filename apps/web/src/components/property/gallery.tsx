'use client';

import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import type { PropertyMedia } from '@dwell-east/domain';

/** Editorial gallery: large lead image + grid, opening a keyboard-navigable lightbox. */
export function Gallery({ media, title }: { media: PropertyMedia[]; title: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const close = useCallback(() => setIndex(null), []);
  const step = useCallback((d: number) => setIndex((i) => (i == null ? i : (i + d + media.length) % media.length)), [media.length]);

  useEffect(() => {
    if (index == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [index, close, step]);

  if (media.length === 0) return <div className="grid aspect-[16/9] place-items-center rounded-[var(--radius-xl)] bg-mint text-primary">Photos coming soon</div>;
  const [lead, ...rest] = media;

  return (
    <>
      <div className="grid gap-2 md:grid-cols-[2fr_1fr] md:gap-3">
        <button onClick={() => setIndex(0)} className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-xl)] md:aspect-auto md:min-h-[460px]" aria-label="Open photo gallery">
          <Image src={lead!.url} alt={lead!.alt} fill priority sizes="(min-width:768px) 66vw, 100vw" className="object-cover transition duration-500 hover:scale-[1.02]" />
        </button>
        {rest.length > 0 && (
          <div className="hidden grid-rows-2 gap-3 md:grid">
            {rest.slice(0, 2).map((m, i) => (
              <button key={m.id} onClick={() => setIndex(i + 1)} className="relative overflow-hidden rounded-[var(--radius-xl)]" aria-label={`Open photo ${i + 2}`}>
                <Image src={m.url} alt={m.alt} fill sizes="33vw" className="object-cover transition duration-500 hover:scale-[1.03]" />
                {i === 1 && media.length > 3 && <span className="absolute bottom-3 right-3 rounded-full bg-surface/95 px-3 py-1 text-sm font-semibold">+{media.length - 3} photos</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {index != null && (
        <div role="dialog" aria-modal="true" aria-label={`${title} photos`} className="fixed inset-0 z-50 flex flex-col bg-[#0b1311]/95 text-white">
          <div className="flex items-center justify-between p-4">
            <p className="text-sm">{index + 1} / {media.length}</p>
            <button onClick={close} className="rounded-full p-2 hover:bg-white/10" aria-label="Close gallery">✕</button>
          </div>
          <div className="relative flex-1">
            <Image src={media[index]!.url} alt={media[index]!.alt} fill sizes="100vw" className="object-contain" />
          </div>
          <p className="px-4 py-2 text-center text-sm text-white/80">{media[index]!.alt}</p>
          {media.length > 1 && (
            <div className="flex justify-center gap-4 pb-6">
              <button onClick={() => step(-1)} className="rounded-full bg-white/10 px-5 py-2 hover:bg-white/20" aria-label="Previous photo">←</button>
              <button onClick={() => step(1)} className="rounded-full bg-white/10 px-5 py-2 hover:bg-white/20" aria-label="Next photo">→</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
