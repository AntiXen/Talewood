"use client";

import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

type Photo = { id: string; src: string; w: number | null; h: number | null };

/** Photo grid with a simple keyboard friendly lightbox. */
export function Gallery({ photos, name }: { photos: Photo[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % photos.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, photos.length]);

  return (
    <>
      <ul className="mt-6 columns-2 gap-3 md:columns-3">
        {photos.map((p, i) => (
          <li key={p.id} className="mb-3 break-inside-avoid">
            <button type="button" onClick={() => setOpen(i)} className="block w-full overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.src}
                alt={`${name}, photo ${i + 1}`}
                loading="lazy"
                width={p.w ?? undefined}
                height={p.h ?? undefined}
                className="h-auto w-full transition-transform duration-500 ease-[var(--ease-soft)] hover:scale-[1.03]"
              />
            </button>
          </li>
        ))}
      </ul>
      {open !== null ? (
        <div role="dialog" aria-modal="true" aria-label={`${name}, photo ${open + 1} of ${photos.length}`} className="fixed inset-0 z-50 grid place-items-center bg-ink-deep/90 p-4" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[open].src} alt={`${name}, photo ${open + 1}`} className="max-h-[85vh] max-w-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
          <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-cream/90 text-ink">
            <X aria-hidden className="h-5 w-5" />
          </button>
          {photos.length > 1 ? (
            <>
              <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + photos.length) % photos.length); }} className="absolute left-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink">
                <CaretLeft aria-hidden className="h-5 w-5" />
              </button>
              <button type="button" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % photos.length); }} className="absolute right-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink">
                <CaretRight aria-hidden className="h-5 w-5" />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
