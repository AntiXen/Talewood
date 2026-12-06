"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, FilmStrip, Tree } from "@phosphor-icons/react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Book3D } from "./book-3d";
import { GardenScene } from "./visuals";

const ease = [0.22, 1, 0.36, 1] as const;

const chapters = [
  {
    icon: FilmStrip,
    kicker: "Keepsake one",
    title: "A memorial video",
    text: "Two to three minutes of their life, set to their own photos and the story you tell. A short version too, for the people who loved them.",
    href: "/pet-memorial-video",
    link: "About the memorial video",
  },
  {
    icon: BookOpen,
    kicker: "Keepsake two",
    title: "A storybook to hold",
    text: "An illustrated book of 8 to 12 pages, drawn to look like them and written from your memories. Read it on screen or print it for the children.",
    href: "/pet-loss-book-for-kids",
    link: "About the storybook",
  },
  {
    icon: Tree,
    kicker: "Keepsake three",
    title: "A garden that keeps growing",
    text: "A quiet place online where every flower a friend plants stays. It follows the seasons where you live and comes back each spring.",
    href: "/virtual-pet-memorial-garden",
    link: "About the memorial garden",
  },
];

const captions = ["She found us on a rainy Tuesday in 2011.", "Every walk ended at the big oak.", "She waited by the blue door, every evening."];

export function CinemaPlayer({ petName = "Biscuit" }: { petName?: string }) {
  const [c, setC] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setC((v) => (v + 1) % captions.length), 3200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative mx-auto w-full max-w-[620px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-[0_40px_120px_rgba(0,0,0,0.6)]" role="img" aria-label={`A frame from a memorial video for ${petName}`}>
      <div className="relative aspect-video overflow-hidden">
        <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="tw-kenburns absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="cp-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f3c58a" />
              <stop offset="0.6" stopColor="#e89a6b" />
              <stop offset="1" stopColor="#7d5a6b" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#cp-sky)" />
          <circle cx="226" cy="98" r="30" fill="#ffe3a8" opacity="0.9" />
          <path d="M0 120 C80 100 160 108 320 112 V180 H0Z" fill="#5d4a52" />
          <path d="M0 140 C90 128 200 134 320 138 V180 H0Z" fill="#3a2f38" />
          <g transform="translate(102 104)">
            <ellipse cx="30" cy="20" rx="22" ry="11" fill="#2a2228" />
            <circle cx="52" cy="8" r="10" fill="#2a2228" />
            <path d="M47 2 q-6 6 -2 14 q5 -4 6 -12z" fill="#1f191e" />
            <path d="M14 26 l-4 12 M24 28 v12 M38 28 l3 12 M46 26 l6 11" stroke="#2a2228" strokeWidth="4" strokeLinecap="round" />
            <path d="M8 18 q-12 -10 -14 -2" stroke="#2a2228" strokeWidth="5" fill="none" strokeLinecap="round" />
          </g>
          <g transform="translate(70 92)">
            <rect x="0" y="0" width="8" height="40" rx="3" fill="#2a2228" />
            <circle cx="4" cy="-4" r="7" fill="#2a2228" />
          </g>
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
        <div className="absolute inset-x-0 bottom-5 flex justify-center px-6">
          <AnimatePresence mode="wait">
            <motion.p
              key={c}
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
              transition={{ duration: 0.8, ease }}
              className="text-center font-[family-name:var(--font-display)] text-[clamp(16px,2.2vw,24px)] text-[#fffaf0]"
            >
              {captions[c]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
      <div className="flex items-center gap-3 bg-[#0b0d14] px-4 py-3">
        <span className="h-2 w-2 rounded-full bg-glow shadow-[0_0_10px_#f2c46d]" />
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-1 rounded-full bg-glow" animate={{ width: ["8%", "92%"] }} transition={{ duration: 9.6, repeat: Infinity, ease: "linear" }} />
        </div>
        <span className="caption-5 text-paper/60">{petName} · 2:40</span>
      </div>
    </div>
  );
}

function Stage({ active, open }: { active: number; open: MotionValue<number> }) {
  const scenes = [
    <CinemaPlayer key="v" />,
    <Book3D key="b" open={open} />,
    <div key="g" className="mx-auto w-full max-w-[600px] overflow-hidden rounded-3xl border border-white/10 shadow-[0_40px_120px_rgba(0,0,0,0.55)]">
      <GardenScene night />
    </div>,
  ];
  return (
    <div className="relative h-full w-full [perspective:1600px]">
      {scenes.map((s, i) => (
        <motion.div
          key={i}
          className="absolute inset-0 flex items-center justify-center"
          initial={false}
          animate={{
            opacity: active === i ? 1 : 0,
            rotateY: active === i ? 0 : i < active ? -18 : 18,
            z: active === i ? 0 : -220,
            scale: active === i ? 1 : 0.9,
            filter: active === i ? "blur(0px)" : "blur(6px)",
          }}
          transition={{ duration: 1, ease }}
          style={{ pointerEvents: active === i ? "auto" : "none" }}
          aria-hidden={active !== i}
        >
          {s}
        </motion.div>
      ))}
    </div>
  );
}

export function KeepsakeStory() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setActive(v < 0.34 ? 0 : v < 0.67 ? 1 : 2));
  const open = useTransform(scrollYProgress, [0.36, 0.58], [0, 1]);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  // A separate progress for the stacked mobile layout
  const mobileRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: mp } = useScroll({ target: mobileRef, offset: ["start 80%", "center 50%"] });
  const mobileOpen = useTransform(mp, [0, 1], [0, 1]);

  return (
    <section data-dark aria-labelledby="keepsakes-title" className="relative bg-night text-paper">
      <div className="mx-auto max-w-6xl px-6 pt-24 md:pt-32">
        <p className="caption-3 uppercase tracking-[0.2em] text-glow">What you receive</p>
        <h2 id="keepsakes-title" className="mt-4 max-w-[760px] display-5 moon-ink md:display-3">
          Three keepsakes, made from your memories
        </h2>
        <p className="mt-5 max-w-[620px] title-2 text-paper/70">
          Most memorial pages hold a photo and a date. This one holds a whole life, in ways you can watch, read aloud and come back to.
        </p>
      </div>

      {/* Desktop: pinned, scroll driven */}
      <div ref={ref} className="relative hidden h-[330vh] lg:block">
        <div className="sticky top-0 grid h-screen grid-cols-[0.85fr_1.15fr] items-center gap-12 overflow-hidden px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
          <div className="relative">
            <div className="absolute -left-6 top-0 h-full w-px bg-white/10">
              <motion.div style={{ height: bar }} className="w-px bg-glow shadow-[0_0_12px_#f2c46d]" />
            </div>
            <ol className="space-y-10">
              {chapters.map((c, i) => (
                <li key={c.title}>
                  <motion.div animate={{ opacity: active === i ? 1 : 0.32, x: active === i ? 0 : -6 }} transition={{ duration: 0.7, ease }}>
                    <p className="flex items-center gap-2 caption-3 uppercase tracking-[0.2em] text-glow">
                      <c.icon aria-hidden className="h-4 w-4" />
                      {c.kicker}
                    </p>
                    <h3 className="mt-3 display-5 text-paper">{c.title}</h3>
                    <motion.div
                      initial={false}
                      animate={{ height: active === i ? "auto" : 0, opacity: active === i ? 1 : 0 }}
                      transition={{ duration: 0.7, ease }}
                      className="overflow-hidden"
                    >
                      <p className="mt-4 max-w-[440px] body-3 text-paper/70">{c.text}</p>
                      <Link href={c.href} className="group mt-5 inline-flex items-center gap-2 body-4 text-glow">
                        {c.link}
                        <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                      </Link>
                    </motion.div>
                  </motion.div>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative h-[70vh]">
            <div className="absolute inset-[10%] rounded-full bg-[radial-gradient(circle,rgba(242,196,109,0.16),transparent_65%)] blur-2xl" aria-hidden="true" />
            <Stage active={active} open={open} />
          </div>
        </div>
      </div>

      {/* Mobile and tablet: stacked */}
      <div className="space-y-20 px-6 pb-24 pt-16 lg:hidden">
        {chapters.map((c, i) => (
          <article key={c.title} className="mx-auto max-w-xl">
            <div ref={i === 1 ? mobileRef : undefined}>
              {i === 0 ? <CinemaPlayer /> : i === 1 ? <Book3D open={mobileOpen} /> : <div className="overflow-hidden rounded-3xl"><GardenScene night /></div>}
            </div>
            <p className="mt-8 flex items-center gap-2 caption-3 uppercase tracking-[0.2em] text-glow">
              <c.icon aria-hidden className="h-4 w-4" />
              {c.kicker}
            </p>
            <h3 className="mt-3 display-5 text-paper">{c.title}</h3>
            <p className="mt-4 body-3 text-paper/70">{c.text}</p>
            <Link href={c.href} className="mt-5 inline-flex items-center gap-2 body-4 text-glow">
              {c.link}
              <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
