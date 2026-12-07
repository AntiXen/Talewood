"use client";

import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";

/**
 * A real 3D storybook. `open` (0 to 1) swings the cover open; the pointer tilts the whole book.
 * Original artwork drawn in code.
 */
export function Book3D({ open, petName = "Biscuit" }: { open: MotionValue<number>; petName?: string }) {
  const coverRotate = useTransform(open, [0, 1], [0, -168]);
  const pageRotate = useTransform(open, [0.35, 1], [0, -150]);
  const bookShift = useTransform(open, [0, 1], ["-50%", "0%"]);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 80, damping: 16 });
  const sry = useSpring(ry, { stiffness: 80, damping: 16 });
  const tiltX = useTransform(srx, (v) => 14 + v);
  const tiltY = useTransform(sry, (v) => -18 + v);

  return (
    <div
      className="relative mx-auto aspect-[4/3] w-full max-w-[560px] overflow-x-clip [perspective:1800px]"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 16);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 12);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      role="img"
      aria-label={`An illustrated storybook about ${petName}, opening to a page with a golden dog running across a meadow`}
    >
      <motion.div style={{ rotateX: tiltX, rotateY: tiltY, x: bookShift }} className="absolute left-1/2 top-[10%] h-[80%] w-[46%] [transform-style:preserve-3d]">
        {/* shadow */}
        <div className="absolute -bottom-10 left-[-90%] right-[-90%] h-12 rounded-[50%] bg-[radial-gradient(ellipse,rgba(0,0,0,0.45),transparent_70%)] [transform:translateZ(-40px)]" />

        {/* right hand page (inside back) */}
        <div className="absolute inset-0 overflow-hidden rounded-r-md rounded-l-sm bg-[#fbf6ea] p-[7%] shadow-[inset_12px_0_24px_rgba(0,0,0,0.08)] [transform:translateZ(-2px)]">
          <p className="caption-5 uppercase tracking-[0.2em] text-muted">Page 5</p>
          <p className="mt-3 font-[family-name:var(--font-display)] text-[clamp(14px,2vw,22px)] leading-snug text-ink">
            Every morning, {petName} waited by the blue door, then ran to the big oak as if she had something important to tell it.
          </p>
          <p className="absolute bottom-[7%] left-[7%] caption-5 text-muted">Written from your own words</p>
        </div>

        {/* turning page with illustration on its back */}
        <motion.div style={{ rotateY: pageRotate }} className="absolute inset-0 origin-left [transform-style:preserve-3d]">
          <div className="absolute inset-0 rounded-r-md bg-[#fdf9ef] [backface-visibility:hidden]" />
          <div className="absolute inset-0 overflow-hidden rounded-l-md bg-[#f3ead8] [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <svg viewBox="0 0 200 260" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <rect width="200" height="260" fill="#f3ead8" />
              <circle cx="150" cy="62" r="26" fill="#f6dfae" />
              <path d="M0 170 C60 146 120 152 200 164 V260 H0Z" fill="#a9bba5" />
              <path d="M0 200 C70 186 140 190 200 198 V260 H0Z" fill="#8ea48b" />
              <g transform="translate(46 128)">
                <ellipse cx="44" cy="26" rx="34" ry="16" fill="#d9a35a" />
                <circle cx="80" cy="12" r="14" fill="#d9a35a" />
                <path d="M74 4 q-8 6 -4 18 q6 -6 8 -16z" fill="#b97f3a" />
                <circle cx="85" cy="11" r="2" fill="#1c1b18" />
                <path d="M12 22 q-16 -12 -20 -2" stroke="#d9a35a" strokeWidth="7" fill="none" strokeLinecap="round" />
                <path d="M24 38 l-9 16 M38 40 l-2 16 M58 40 l7 15 M70 37 l11 12" stroke="#b97f3a" strokeWidth="6" strokeLinecap="round" />
              </g>
              <g fill="#e8a0a8">
                <circle cx="30" cy="214" r="4" /><circle cx="160" cy="220" r="4" /><circle cx="110" cy="232" r="4" />
              </g>
            </svg>
          </div>
        </motion.div>

        {/* cover */}
        <motion.div style={{ rotateY: coverRotate }} className="absolute inset-0 origin-left [transform-style:preserve-3d]">
          <div
            className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-r-md rounded-l-sm p-[8%] [backface-visibility:hidden]"
            style={{ background: "linear-gradient(145deg, #8f3a5a, #4a2240)", boxShadow: "inset 6px 0 0 rgba(0,0,0,0.25), 0 30px 60px rgba(0,0,0,0.35)" }}
          >
            <div className="absolute inset-[5%] rounded-sm border border-[#e0c58a]/40" />
            <p className="relative caption-5 uppercase tracking-[0.3em] text-[#e0c58a]">A Talewood story</p>
            <div className="relative">
              <svg viewBox="0 0 60 60" className="mb-3 h-12 w-12" aria-hidden="true">
                <circle cx="30" cy="26" r="14" fill="#f2c46d" opacity="0.35" />
                <circle cx="30" cy="26" r="5" fill="#f2c46d" />
                <path d="M30 56V34m0 0c-3-4-8-6-13-5m13 5c3-5 8-6 13-5" stroke="#e0c58a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              </svg>
              <p className="font-[family-name:var(--font-display)] text-[clamp(22px,3.4vw,40px)] leading-none text-[#f6efdf]">{petName}</p>
              <p className="mt-2 caption-4 text-[#e0c58a]/80">and the big oak tree</p>
            </div>
          </div>
          <div className="absolute inset-0 rounded-l-md bg-[#efe6d2] [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <div className="flex h-full items-center justify-center p-[10%] text-center">
              <p className="font-[family-name:var(--font-display)] text-[clamp(14px,1.8vw,20px)] leading-snug text-ink/80">
                For everyone who ever waited by the door for her.
              </p>
            </div>
          </div>
        </motion.div>

        {/* page edges for thickness */}
        <div className="absolute bottom-[1%] right-[-1.5%] top-[1%] w-[3%] rounded-r-sm bg-[repeating-linear-gradient(90deg,#efe6d2_0_1px,#fbf6ea_1px_3px)] [transform:translateZ(-4px)]" />
      </motion.div>
    </div>
  );
}

/** Book that opens as it scrolls into view, for use in server components. */
export function BookOnScroll({ petName }: { petName?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "center 50%"] });
  return (
    <div ref={ref} className="rounded-3xl bg-night p-6 md:p-10">
      <Book3D open={scrollYProgress} petName={petName} />
    </div>
  );
}
