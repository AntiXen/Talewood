"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Large tagline whose words move from a muted tone to full ink, one at a time,
 * as they cross a line near the middle of the screen (landing-page-design B11).
 */
export function TaglineReveal({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const words = lines.flatMap((l, li) => l.split(" ").map((w, wi) => ({ w, key: `${li}-${wi}`, line: li })));
  const [lit, setLit] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const trigger = window.innerHeight * 0.62;
        const progress = (trigger - r.top) / Math.max(r.height, 1);
        setLit(Math.max(0, Math.min(words.length, Math.round(progress * words.length * 1.15))));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduced, words.length]);

  return (
    <section aria-label="What we believe" className="px-6 py-24 md:py-32">
      <div ref={ref} className="mx-auto max-w-[680px]">
        <p className="heading-4 md:heading-2">
          {lines.map((line, li) => (
            <span key={li} className="block">
              {words
                .filter((x) => x.line === li)
                .map((x) => {
                  const index = words.findIndex((y) => y.key === x.key);
                  const on = reduced || index < lit;
                  return (
                    <span
                      key={x.key}
                      className="transition-colors duration-500 ease-[var(--ease-soft)]"
                      style={{ color: on ? "var(--color-ink)" : "rgba(28,27,24,0.28)" }}
                    >
                      {x.w}{" "}
                    </span>
                  );
                })}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
