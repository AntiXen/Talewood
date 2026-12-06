"use client";

import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { RisingLanterns } from "./night-sky";

function RevealWord({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.18, 1]);
  const y = useTransform(progress, range, [6, 0]);
  const blur = useTransform(progress, range, ["blur(4px)", "blur(0px)"]);
  return (
    <motion.span style={{ opacity, y, filter: blur }} className="inline-block">
      {word}&nbsp;
    </motion.span>
  );
}

/**
 * Large tagline on the night sky. Each word lights up in reading order as the section scrolls
 * (landing-page-design B11). Reduced motion users see the final text.
 */
export function TaglineReveal({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 45%"] });
  const words = lines.flatMap((l, li) => l.split(" ").map((w) => ({ w, line: li })));

  return (
    <section data-dark aria-label="What we believe" className="grain relative isolate overflow-hidden bg-night px-6 py-32 md:py-48">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute left-1/2 top-1/2 h-[60vh] w-[60vh] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(242,196,109,0.14),transparent_60%)]" />
      </div>
      <RisingLanterns count={7} seed={11} />
      <div ref={ref} className="relative mx-auto max-w-[900px] text-center">
        <p className="display-4 text-paper md:display-2">
          {lines.map((line, li) => (
            <span key={li} className="block">
              {words.map((x, i) =>
                x.line === li ? <RevealWord key={i} word={x.w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} /> : null,
              )}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
