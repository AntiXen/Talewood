"use client";

import { Flower } from "@phosphor-icons/react";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef } from "react";
import { Fireflies, RisingLanterns, Stars } from "./night-sky";
import { WaitlistForm } from "./waitlist-form";

const ease = [0.22, 1, 0.36, 1] as const;

function Word({ children, i }: { children: string; i: number }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
      <motion.span
        className="inline-block"
        initial={{ y: "110%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration: 1.1, ease, delay: 0.25 + i * 0.07 }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/** Full screen night meadow. Layers drift at different speeds on scroll and follow the pointer slightly. */
export function HomeHero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 40, damping: 18 });
  const sy = useSpring(my, { stiffness: 40, damping: 18 });

  const skyY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const moonY = useTransform(scrollYProgress, [0, 1], ["0%", "45%"]);
  const farY = useTransform(scrollYProgress, [0, 1], ["0%", "28%"]);
  const midY = useTransform(scrollYProgress, [0, 1], ["0%", "16%"]);
  const nearY = useTransform(scrollYProgress, [0, 1], ["0%", "6%"]);
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const moonX = useTransform(sx, (v) => v * -18);
  const farX = useTransform(sx, (v) => v * -10);
  const midX = useTransform(sx, (v) => v * -22);
  const nearX = useTransform(sx, (v) => v * -38);

  const onMove = (e: React.PointerEvent) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  const line1 = ["An", "online", "pet", "memorial"];
  const line2 = ["where", "their", "story"];
  const line3 = ["keeps", "growing"];

  return (
    <section
      ref={ref}
      onPointerMove={onMove}
      data-dark
      className="grain relative isolate flex min-h-[100svh] items-center overflow-hidden bg-night text-paper"
      aria-label="Introduction"
    >
      {/* sky */}
      <motion.div style={{ y: reduce ? 0 : skyY }} className="absolute inset-0 -z-10 will-change-transform" aria-hidden="true">
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, #070a12 0%, #0d111c 35%, #1a1f33 65%, #3a2f3a 88%, #5b4136 100%)" }} />
        <Stars count={90} />
      </motion.div>

      {/* moon and glow */}
      <motion.div style={{ y: reduce ? 0 : moonY, x: moonX }} className="absolute right-[6%] top-[9%] -z-10 will-change-transform md:right-[12%] md:top-[14%]" aria-hidden="true">
        <div className="absolute -inset-40 rounded-full" style={{ background: "radial-gradient(circle, rgba(246,239,223,0.18), transparent 60%)" }} />
        <div className="h-14 w-14 rounded-full md:h-32 md:w-32" style={{ background: "radial-gradient(circle at 35% 35%, #fffaf0, #e9dfc8 60%, #cfc3a8)", boxShadow: "0 0 80px rgba(246,239,223,0.35)" }} />
      </motion.div>

      <RisingLanterns count={9} />

      {/* far hills */}
      <motion.svg style={{ y: reduce ? 0 : farY, x: farX }} viewBox="0 0 1440 400" preserveAspectRatio="none" className="absolute inset-x-[-4%] bottom-[18%] -z-10 h-[34vh] w-[108%] will-change-transform" aria-hidden="true">
        <path d="M0 260 C180 180 320 210 480 230 C660 252 760 150 940 170 C1120 190 1260 240 1440 200 V400 H0Z" fill="#1c2236" />
      </motion.svg>

      {/* mid hills with trees */}
      <motion.svg style={{ y: reduce ? 0 : midY, x: midX }} viewBox="0 0 1440 400" preserveAspectRatio="none" className="absolute inset-x-[-5%] bottom-[8%] -z-10 h-[32vh] w-[110%] will-change-transform" aria-hidden="true">
        <path d="M0 250 C240 200 420 240 640 250 C860 260 1040 200 1240 214 C1340 222 1400 236 1440 240 V400 H0Z" fill="#141a2a" />
        {[120, 180, 1180, 1250, 1320].map((x, i) => (
          <path key={x} d={`M${x} ${236 - (i % 2) * 14} l-22 60 h44z M${x} ${206 - (i % 2) * 14} l-16 50 h32z`} fill="#10151f" />
        ))}
      </motion.svg>

      {/* near meadow */}
      <motion.div style={{ y: reduce ? 0 : nearY, x: nearX }} className="absolute inset-x-[-6%] bottom-[-2%] -z-10 h-[24vh] will-change-transform" aria-hidden="true">
        <svg viewBox="0 0 1440 260" preserveAspectRatio="none" className="h-full w-full">
          <path d="M0 110 C260 70 520 96 760 104 C1000 112 1220 74 1440 92 V260 H0Z" fill="#0b0f18" />
          {Array.from({ length: 46 }, (_, i) => {
            const x = 20 + i * 31 + (i % 3) * 7;
            const h = 26 + ((i * 37) % 30);
            return <path key={i} d={`M${x} ${118} q${(i % 2 ? 6 : -6)} -${h / 2} ${(i % 2 ? 2 : -2)} -${h}`} stroke="#18202f" strokeWidth="3" fill="none" strokeLinecap="round" />;
          })}
        </svg>
      </motion.div>

      <Fireflies density={16} />

      {/* copy */}
      <motion.div style={{ y: reduce ? 0 : textY, opacity: fade }} className="relative mx-auto w-full max-w-6xl px-6 pb-24 pt-36 md:pt-40">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease, delay: 0.1 }}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 caption-4 text-paper/80"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_10px_#f2c46d]" />
          Opening soon for dogs, cats and every companion
        </motion.p>

        <h1 className="mt-6 max-w-[900px]">
          <span className="block title-1 text-paper/70 md:heading-5">
            {line1.map((w, i) => (
              <span key={w + i}>
                <Word i={i}>{w}</Word>{" "}
              </span>
            ))}
          </span>
          <span className="mt-2 block display-4 moon-ink md:display-1">
            {line2.map((w, i) => (
              <span key={w + i}>
                <Word i={i + 4}>{w}</Word>{" "}
              </span>
            ))}
            <br />
            {line3.map((w, i) => (
              <span key={w + i}>
                <Word i={i + 7}>{w}</Word>{" "}
              </span>
            ))}
          </span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease, delay: 1 }}
          className="mt-8 max-w-[560px] title-2 text-paper/75"
        >
          Answer a few gentle questions. From your own photos and words, we make a memorial video, a picture book your family can hold, and a quiet garden that
          friends can visit and fill with flowers.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease, delay: 1.15 }}
          className="mt-10 max-w-lg rounded-2xl border border-white/10 bg-[#141a2a]/90 p-4 shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
        >
          <WaitlistForm dark />
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.4 }}
          className="mt-6 flex items-center gap-2 caption-2 text-paper/60"
        >
          <Flower aria-hidden className="h-4 w-4 text-glow" />
          The memorial page is free, forever. Nothing you share is ever deleted.
        </motion.p>
      </motion.div>

      {/* scroll cue */}
      <motion.div style={{ opacity: fade }} className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 md:flex" aria-hidden="true">
        <span className="caption-5 uppercase tracking-[0.3em] text-paper/50">Scroll</span>
        <span className="relative h-10 w-px overflow-hidden bg-white/15">
          <motion.span
            className="absolute inset-x-0 top-0 h-4 bg-glow"
            animate={{ y: [-16, 40] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </motion.div>

      {/* fade into the page */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-night" aria-hidden="true" />
    </section>
  );
}
