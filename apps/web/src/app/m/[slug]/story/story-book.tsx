"use client";

/* The picture book reader: one spread at a time (painting on the left, words on the right; stacked
   on phones), turned with the arrows, the keyboard or a swipe. Printing lays every page out on its
   own landscape sheet, so "Save as PDF" gives a book the family can keep or print. */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  CaretLeft,
  CaretRight,
  Printer,
} from "@phosphor-icons/react";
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

function Art({
  page,
  name,
  priority = false,
}: {
  page: StoryPage;
  name: string;
  priority?: boolean;
}) {
  const deco = page.deco ? DECO[page.deco]?.(page.scene) : null;
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#cfe0c4]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={gardenSrc(`scene-${page.scene}`)}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        fetchPriority={priority ? "high" : "auto"}
      />
      {page.photo ? (
        <div className="absolute left-1/2 top-[47%] aspect-square w-[64%] max-w-[26rem] -translate-x-1/2 -translate-y-1/2">
          <div
            aria-hidden
            className="absolute -inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(255,244,224,0.95)_55%,rgba(255,244,224,0)_72%)]"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={page.photo}
            alt={`${name}`}
            className="relative h-full w-full rounded-full object-cover"
            style={{
              filter: "saturate(1.06) contrast(1.03) sepia(0.12)",
              maskImage: "radial-gradient(circle, #000 60%, transparent 71%)",
              WebkitMaskImage:
                "radial-gradient(circle, #000 60%, transparent 71%)",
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
        <p className="caption-3 uppercase tracking-[0.25em] text-ink-soft">
          A Talewood picture book
        </p>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-5xl font-medium leading-tight text-ink md:text-6xl">
          {page.lines[0]}
        </h1>
        <p className="mt-4 title-2 font-normal text-ink-soft">
          {page.lines[1]}
        </p>
      </div>
    );
  }
  const last = page.kind === "end" ? page.lines[page.lines.length - 1] : null;
  const lines = last ? page.lines.slice(0, -1) : page.lines;
  return (
    <div className="flex h-full flex-col justify-center px-7 py-8 md:px-12">
      <div className="space-y-4">
        {lines.map((l) => (
          <p
            key={l}
            className="font-[family-name:var(--font-display)] text-2xl leading-snug text-ink md:text-[1.75rem] md:leading-[2.4rem]"
          >
            {l}
          </p>
        ))}
      </div>
      {page.quote ? (
        <blockquote className="mt-6 rounded-3xl bg-[#fff3e2] px-5 py-4 md:px-6 md:py-5">
          <p className="whitespace-pre-line title-2 font-normal leading-8 text-ink-soft">
            <span
              aria-hidden
              className="mr-1 font-[family-name:var(--font-display)] text-3xl leading-none text-sage"
            >
              “
            </span>
            {page.quote}
            <span
              aria-hidden
              className="ml-1 font-[family-name:var(--font-display)] text-3xl leading-none text-sage"
            >
              ”
            </span>
          </p>
          <footer className="mt-2 caption-4 text-muted">
            {page.quoteBy ?? `${name}'s family`}
          </footer>
        </blockquote>
      ) : null}
      {last ? (
        <p className="mt-10 text-center font-[family-name:var(--font-display)] text-3xl text-ink">
          {last}
        </p>
      ) : null}
    </div>
  );
}

/** A page surface: paper colour, the gutter shadow on the side that meets the spine. */
function Leaf({
  side,
  children,
}: {
  side: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#fffaf2]">
      {children}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 w-10 ${side === "left" ? "right-0 bg-gradient-to-l" : "left-0 bg-gradient-to-r"} from-[rgba(58,34,69,0.14)] to-transparent`}
      />
    </div>
  );
}

type Turn = { dir: 1 | -1; from: number };

export function StoryBook({
  pages,
  name,
  back,
}: {
  pages: StoryPage[];
  name: string;
  back: string;
}) {
  const [i, setI] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const reduce = useReducedMotion();
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const go = useCallback(
    (d: number) => {
      if (turn) return;
      const n = i + d;
      if (n < 0 || n >= pages.length) return;
      if (reduce) return setI(n);
      setTurn({ dir: d > 0 ? 1 : -1, from: i });
    },
    [i, turn, pages.length, reduce],
  );
  const jump = (n: number) => {
    if (turn || n === i) return;
    if (Math.abs(n - i) === 1 && !reduce) return go(n - i);
    setI(n);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // the pages on either side start loading before they are turned to
  useEffect(() => {
    for (const p of [pages[i + 1], pages[i - 1]]) {
      if (!p) continue;
      for (const src of [gardenSrc(`scene-${p.scene}`), p.photo].filter(
        Boolean,
      ) as string[]) {
        const img = new Image();
        img.src = src;
      }
    }
  }, [i, pages]);

  const done = () => {
    if (!turn) return;
    setI(turn.from + turn.dir);
    setTurn(null);
  };

  const start = useRef<{ x: number; y: number } | null>(null);
  const cur = pages[i];
  const nxt = turn ? pages[turn.from + turn.dir] : null;
  const ease: [number, number, number, number] = [0.45, 0.05, 0.25, 1];
  const dur = 0.95;

  /* ---- what lies still under the turning leaf ---- */
  // a two page spread: painting on the left, words on the right
  const staticLeft = turn && turn.dir === -1 ? nxt! : cur;
  const staticRight = turn && turn.dir === 1 ? nxt! : cur;

  return (
    <div className="min-h-[100svh] bg-[#f3e6d4] pb-10 pt-24 print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4">
        <Link
          href={back}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 body-5 text-ink hover:bg-white/60"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" /> {name}&apos;s garden
        </Link>
        <p className="caption-2 text-ink-soft" aria-live="polite">
          Page {i + 1} of {pages.length}
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 button-sm text-cream"
        >
          <Printer aria-hidden className="h-4 w-4" />{" "}
          <span className="hidden sm:inline">Print or save as PDF</span>
          <span className="sm:hidden">Print</span>
        </button>
      </div>

      <div className="relative mx-auto mt-5 max-w-6xl px-4">
        <div
          className="relative touch-pan-y select-none"
          onPointerDown={(e) =>
            (start.current = { x: e.clientX, y: e.clientY })
          }
          onPointerUp={(e) => {
            const st = start.current;
            start.current = null;
            if (!st) return;
            const dx = e.clientX - st.x,
              dy = e.clientY - st.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy))
              go(dx < 0 ? 1 : -1);
          }}
        >
          {wide ? (
            /* ---------- desktop: an open book, the right page turns over the spine ---------- */
            <div
              aria-label={`Page ${i + 1}`}
              className="relative aspect-[16/9.4] w-full rounded-[1.25rem] bg-[#e8d8c2] p-2 shadow-[0_40px_90px_rgba(58,34,69,0.22)] [perspective:2600px]"
            >
              <div className="relative h-full w-full [transform-style:preserve-3d]">
                {/* still pages */}
                <div className="absolute inset-y-0 left-0 w-1/2 overflow-hidden rounded-l-[0.9rem]">
                  <Leaf side="left">
                    <Art page={staticLeft} name={name} priority={i === 0} />
                  </Leaf>
                </div>
                <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden rounded-r-[0.9rem]">
                  <Leaf side="right">
                    <Words page={staticRight} name={name} />
                  </Leaf>
                  {/* the shadow the turning page throws on the page below */}
                  {turn && turn.dir === 1 ? (
                    <motion.span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[rgba(42,23,51,0.35)] to-transparent"
                      initial={{ opacity: 0.9 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: dur, ease }}
                    />
                  ) : null}
                </div>
                {turn && turn.dir === -1 ? (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 rounded-l-[0.9rem] bg-gradient-to-l from-[rgba(42,23,51,0.35)] to-transparent"
                    initial={{ opacity: 0.9 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: dur, ease }}
                  />
                ) : null}

                {/* the leaf being turned: its front is the page it leaves, its back the page it brings */}
                {turn ? (
                  <motion.div
                    key={`${turn.from}-${turn.dir}`}
                    className={`absolute inset-y-0 w-1/2 [transform-style:preserve-3d] ${turn.dir === 1 ? "right-0 origin-left" : "left-0 origin-right"}`}
                    initial={{ rotateY: 0 }}
                    animate={{ rotateY: turn.dir === 1 ? -180 : 180 }}
                    transition={{ duration: dur, ease }}
                    onAnimationComplete={done}
                  >
                    <div
                      className={`absolute inset-0 overflow-hidden [backface-visibility:hidden] ${turn.dir === 1 ? "rounded-r-[0.9rem]" : "rounded-l-[0.9rem]"}`}
                    >
                      <Leaf side={turn.dir === 1 ? "right" : "left"}>
                        {turn.dir === 1 ? (
                          <Words page={cur} name={name} />
                        ) : (
                          <Art page={cur} name={name} />
                        )}
                      </Leaf>
                      <motion.span
                        aria-hidden
                        className={`pointer-events-none absolute inset-0 ${turn.dir === 1 ? "bg-gradient-to-l" : "bg-gradient-to-r"} from-[rgba(42,23,51,0.45)] via-[rgba(42,23,51,0.12)] to-transparent`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 0.9, 0.9] }}
                        transition={{ duration: dur / 2, ease: "easeIn" }}
                      />
                    </div>
                    <div
                      className={`absolute inset-0 overflow-hidden [backface-visibility:hidden] [transform:rotateY(180deg)] ${turn.dir === 1 ? "rounded-l-[0.9rem]" : "rounded-r-[0.9rem]"}`}
                    >
                      <Leaf side={turn.dir === 1 ? "left" : "right"}>
                        {turn.dir === 1 ? (
                          <Art page={nxt!} name={name} />
                        ) : (
                          <Words page={nxt!} name={name} />
                        )}
                      </Leaf>
                      <motion.span
                        aria-hidden
                        className={`pointer-events-none absolute inset-0 ${turn.dir === 1 ? "bg-gradient-to-l" : "bg-gradient-to-r"} from-[rgba(42,23,51,0.4)] to-transparent`}
                        initial={{ opacity: 0.9 }}
                        animate={{ opacity: 0 }}
                        transition={{
                          duration: dur / 2,
                          delay: dur / 2,
                          ease: "easeOut",
                        }}
                      />
                    </div>
                  </motion.div>
                ) : null}

                {/* the spine */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-px -translate-x-1/2 bg-[rgba(58,34,69,0.18)]"
                />
              </div>
            </div>
          ) : (
            /* ---------- phone: one page at a time, lifted from the left edge like a notebook ---------- */
            <div
              aria-label={`Page ${i + 1}`}
              className="relative [perspective:1800px]"
            >
              {/* the page underneath (next when going forward), sized by its own content */}
              <div className="overflow-hidden rounded-[1.75rem] bg-[#fffaf2] shadow-[0_24px_60px_rgba(58,34,69,0.18)]">
                <div className="relative aspect-[4/3]">
                  <Art
                    page={turn && turn.dir === 1 ? nxt! : cur}
                    name={name}
                    priority={i === 0}
                  />
                </div>
                <div className="min-h-[19rem]">
                  <Words
                    page={turn && turn.dir === 1 ? nxt! : cur}
                    name={name}
                  />
                </div>
              </div>
              {turn ? (
                <motion.div
                  key={`${turn.from}-${turn.dir}`}
                  className="absolute inset-0 origin-left [transform-style:preserve-3d]"
                  initial={{ rotateY: turn.dir === 1 ? 0 : -180 }}
                  animate={{ rotateY: turn.dir === 1 ? -180 : 0 }}
                  transition={{ duration: dur * 0.85, ease }}
                  onAnimationComplete={done}
                >
                  <div className="absolute inset-0 overflow-hidden rounded-[1.75rem] bg-[#fffaf2] [backface-visibility:hidden]">
                    <div className="relative aspect-[4/3]">
                      <Art page={turn.dir === 1 ? cur : nxt!} name={name} />
                    </div>
                    <Words page={turn.dir === 1 ? cur : nxt!} name={name} />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[rgba(42,23,51,0.25)] to-transparent"
                    />
                  </div>
                  {/* the back of the sheet: plain paper */}
                  <div className="absolute inset-0 rounded-[1.75rem] bg-[#f6ecdc] [backface-visibility:hidden] [transform:rotateY(180deg)]" />
                </motion.div>
              ) : null}
            </div>
          )}

          <button
            type="button"
            onClick={() => go(-1)}
            disabled={i === 0 || !!turn}
            aria-label="Previous page"
            className="absolute left-0 top-1/2 z-20 hidden h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-cream text-ink shadow-[0_8px_24px_rgba(58,34,69,0.18)] transition-opacity disabled:opacity-0 md:grid"
          >
            <CaretLeft aria-hidden className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={i === pages.length - 1 || !!turn}
            aria-label="Next page"
            className="absolute right-0 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full bg-cream text-ink shadow-[0_8px_24px_rgba(58,34,69,0.18)] transition-opacity disabled:opacity-0 md:grid"
          >
            <CaretRight aria-hidden className="h-5 w-5" />
          </button>
        </div>

        {/* phone controls and page dots */}
        <div className="mt-5 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={i === 0}
            aria-label="Previous page"
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-ink shadow-[0_6px_16px_rgba(58,34,69,0.14)] disabled:opacity-40 md:hidden"
          >
            <CaretLeft aria-hidden className="h-5 w-5" />
          </button>
          <div className="flex flex-wrap justify-center gap-1.5">
            {pages.map((p, n) => (
              <button
                key={p.id}
                type="button"
                onClick={() => jump(n)}
                aria-label={`Go to page ${n + 1}`}
                aria-current={n === i ? "page" : undefined}
                className={`h-2 rounded-full transition-all duration-300 ${n === i ? "w-6 bg-ink" : "w-2 bg-ink/25 hover:bg-ink/50"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={i === pages.length - 1}
            aria-label="Next page"
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-ink shadow-[0_6px_16px_rgba(58,34,69,0.14)] disabled:opacity-40 md:hidden"
          >
            <CaretRight aria-hidden className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Every page on its own landscape sheet, shown only when printing. */
export function PrintedBook({
  pages,
  name,
}: {
  pages: StoryPage[];
  name: string;
}) {
  return (
    <div className="hidden print:block">
      <style>{`@media print { @page { size: A4 landscape; margin: 0; } html, body { background: #fffaf2 !important; } header, footer, [data-site-chrome] { display: none !important; } }`}</style>
      {pages.map((p) => (
        <section
          key={p.id}
          className="grid h-[210mm] w-[297mm] grid-cols-2 overflow-hidden bg-[#fffaf2] [break-after:page] last:[break-after:auto] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
        >
          <Art page={p} name={name} />
          <Words page={p} name={name} />
        </section>
      ))}
    </div>
  );
}
