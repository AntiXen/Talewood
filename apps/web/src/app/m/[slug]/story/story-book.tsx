"use client";

/* The picture book reader: one spread at a time (painting on the left, words on the right; stacked
   on phones), turned with the arrows, the keyboard or a swipe. Printing lays every page out on its
   own landscape sheet, so "Save as PDF" gives a book the family can keep or print. */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, CaretLeft, CaretRight, Printer } from "@phosphor-icons/react";
import type { StoryPage } from "@/content/story";
import { gardenSrc } from "@/components/garden/asset";

const DECO: Record<string, (season: string) => string> = {
  tree: (s) => `tree-${s}`,
  heart: () => "heart",
  ball: () => "ball",
  mouse: () => "mouse",
  candle: () => "candle",
  porchlight: () => "porchlight",
};

function Art({ page, name, priority = false }: { page: StoryPage; name: string; priority?: boolean }) {
  const deco = page.deco ? DECO[page.deco]?.(page.scene) : null;
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#cfe0c4]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={gardenSrc(`scene-${page.scene}`)} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority={priority ? "high" : "auto"} />
      {page.photo ? (
        <div className="absolute left-1/2 top-[47%] aspect-square w-[64%] max-w-[26rem] -translate-x-1/2 -translate-y-1/2">
          <div aria-hidden className="absolute -inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(255,244,224,0.95)_55%,rgba(255,244,224,0)_72%)]" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={page.photo}
            alt={`${name}`}
            className="relative h-full w-full rounded-full object-cover"
            style={{
              filter: "saturate(1.06) contrast(1.03) sepia(0.12)",
              maskImage: "radial-gradient(circle, #000 60%, transparent 71%)",
              WebkitMaskImage: "radial-gradient(circle, #000 60%, transparent 71%)",
            }}
          />
        </div>
      ) : deco ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={gardenSrc(deco)}
          alt=""
          className={`absolute bottom-[8%] left-1/2 -translate-x-1/2 object-contain drop-shadow-[0_10px_18px_rgba(58,34,69,0.18)] ${page.deco === "tree" ? "h-[88%]" : page.deco === "porchlight" ? "h-[58%]" : "h-[30%]"}`}
        />
      ) : null}
    </div>
  );
}

function Words({ page, name }: { page: StoryPage; name: string }) {
  if (page.kind === "cover") {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <p className="caption-3 uppercase tracking-[0.25em] text-ink-soft">A Talewood picture book</p>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-5xl font-medium leading-tight text-ink md:text-6xl">{page.lines[0]}</h1>
        <p className="mt-4 title-2 font-normal text-ink-soft">{page.lines[1]}</p>
      </div>
    );
  }
  const last = page.kind === "end" ? page.lines[page.lines.length - 1] : null;
  const lines = last ? page.lines.slice(0, -1) : page.lines;
  return (
    <div className="flex h-full flex-col justify-center px-7 py-8 md:px-12">
      <div className="space-y-4">
        {lines.map((l) => (
          <p key={l} className="font-[family-name:var(--font-display)] text-2xl leading-snug text-ink md:text-[1.75rem] md:leading-[2.4rem]">
            {l}
          </p>
        ))}
      </div>
      {page.quote ? (
        <blockquote className="mt-6 rounded-3xl bg-[#fff3e2] px-5 py-4 md:px-6 md:py-5">
          <p className="whitespace-pre-line title-2 font-normal leading-8 text-ink-soft">
            <span aria-hidden className="mr-1 font-[family-name:var(--font-display)] text-3xl leading-none text-sage">“</span>
            {page.quote}
            <span aria-hidden className="ml-1 font-[family-name:var(--font-display)] text-3xl leading-none text-sage">”</span>
          </p>
          <footer className="mt-2 caption-4 text-muted">{page.quoteBy ?? `${name}'s family`}</footer>
        </blockquote>
      ) : null}
      {last ? <p className="mt-10 text-center font-[family-name:var(--font-display)] text-3xl text-ink">{last}</p> : null}
    </div>
  );
}

export function StoryBook({ pages, name, back }: { pages: StoryPage[]; name: string; back: string }) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const reduce = useReducedMotion();
  const go = useCallback(
    (d: number) => {
      setI((cur) => {
        const n = Math.max(0, Math.min(pages.length - 1, cur + d));
        if (n !== cur) setDir(d);
        return n;
      });
    },
    [pages.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // the next page's painting and photo start loading before it is turned to
  useEffect(() => {
    const p = pages[i + 1];
    if (!p) return;
    for (const src of [gardenSrc(`scene-${p.scene}`), p.photo].filter(Boolean) as string[]) {
      const img = new Image();
      img.src = src;
    }
  }, [i, pages]);

  const start = useRef<{ x: number; y: number } | null>(null);
  const page = pages[i];

  return (
    <div className="min-h-[100svh] bg-[#f7ecdd] pb-10 pt-24 print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4">
        <Link href={back} className="inline-flex items-center gap-2 rounded-full px-3 py-2 body-5 text-ink hover:bg-white/60">
          <ArrowLeft aria-hidden className="h-4 w-4" /> {name}&apos;s garden
        </Link>
        <p className="caption-2 text-ink-soft" aria-live="polite">
          Page {i + 1} of {pages.length}
        </p>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 button-sm text-cream">
          <Printer aria-hidden className="h-4 w-4" /> <span className="hidden sm:inline">Print or save as PDF</span>
          <span className="sm:hidden">Print</span>
        </button>
      </div>

      <div className="relative mx-auto mt-5 max-w-6xl px-4 [perspective:1800px]">
        <div
          className="relative touch-pan-y select-none"
          onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={(e) => {
            const s = start.current;
            start.current = null;
            if (!s) return;
            const dx = e.clientX - s.x, dy = e.clientY - s.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
          }}
        >
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.section
              key={page.id}
              custom={dir}
              aria-label={`Page ${i + 1}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: dir * -28, x: dir * 60 }}
              animate={{ opacity: 1, rotateY: 0, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, rotateY: dir * 28, x: dir * -60 }}
              transition={{ duration: reduce ? 0.2 : 0.55, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: dir > 0 ? "left center" : "right center" }}
              className="grid overflow-hidden rounded-[2rem] bg-[#fffaf2] shadow-[0_30px_80px_rgba(58,34,69,0.18),0_2px_0_rgba(58,34,69,0.04)] md:aspect-[16/9.4] md:grid-cols-2"
            >
              <div className="aspect-[4/3] md:aspect-auto">
                <Art page={page} name={name} priority={i === 0} />
              </div>
              <div className="relative min-h-[18rem]">
                {/* the book's gutter */}
                <span aria-hidden className="absolute inset-y-0 left-0 hidden w-8 bg-gradient-to-r from-[rgba(58,34,69,0.08)] to-transparent md:block" />
                <Words page={page} name={name} />
              </div>
            </motion.section>
          </AnimatePresence>

          <button
            type="button"
            onClick={() => go(-1)}
            disabled={i === 0}
            aria-label="Previous page"
            className="absolute left-0 top-1/2 hidden h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-cream text-ink shadow-[0_8px_24px_rgba(58,34,69,0.18)] transition-opacity disabled:opacity-0 md:grid"
          >
            <CaretLeft aria-hidden className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={i === pages.length - 1}
            aria-label="Next page"
            className="absolute right-0 top-1/2 hidden h-12 w-12 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full bg-cream text-ink shadow-[0_8px_24px_rgba(58,34,69,0.18)] transition-opacity disabled:opacity-0 md:grid"
          >
            <CaretRight aria-hidden className="h-5 w-5" />
          </button>
        </div>

        {/* phone controls and page dots */}
        <div className="mt-5 flex items-center justify-center gap-4">
          <button type="button" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous page" className="grid h-11 w-11 place-items-center rounded-full bg-cream text-ink shadow-[0_6px_16px_rgba(58,34,69,0.14)] disabled:opacity-40 md:hidden">
            <CaretLeft aria-hidden className="h-5 w-5" />
          </button>
          <div className="flex flex-wrap justify-center gap-1.5">
            {pages.map((p, n) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setDir(n > i ? 1 : -1);
                  setI(n);
                }}
                aria-label={`Go to page ${n + 1}`}
                aria-current={n === i ? "page" : undefined}
                className={`h-2 rounded-full transition-all duration-300 ${n === i ? "w-6 bg-ink" : "w-2 bg-ink/25 hover:bg-ink/50"}`}
              />
            ))}
          </div>
          <button type="button" onClick={() => go(1)} disabled={i === pages.length - 1} aria-label="Next page" className="grid h-11 w-11 place-items-center rounded-full bg-cream text-ink shadow-[0_6px_16px_rgba(58,34,69,0.14)] disabled:opacity-40 md:hidden">
            <CaretRight aria-hidden className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Every page on its own landscape sheet, shown only when printing. */
export function PrintedBook({ pages, name }: { pages: StoryPage[]; name: string }) {
  return (
    <div className="hidden print:block">
      <style>{`@media print { @page { size: A4 landscape; margin: 0; } html, body { background: #fffaf2 !important; } header, footer, [data-site-chrome] { display: none !important; } }`}</style>
      {pages.map((p) => (
        <section key={p.id} className="grid h-[210mm] w-[297mm] grid-cols-2 overflow-hidden bg-[#fffaf2] [break-after:page] last:[break-after:auto] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          <Art page={p} name={name} />
          <Words page={p} name={name} />
        </section>
      ))}
    </div>
  );
}
