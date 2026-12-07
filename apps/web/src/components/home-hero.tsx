"use client";

import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";

const ease = [0.22, 1, 0.36, 1] as const;

/* ---------- Scene tunables ----------------------------------------------
   Vertical positions are fractions of the hero height.
   top/bottom: where a layer's first painted row and last row land.
   speed: multiple of the ground speed (meadow = 1).                       */
const SOURCE_W = 2048;
const SOURCE_H = 768;
const LAYERS: { src: string; srcTop: number; top: number; bottom: number; speed: number; ground?: boolean; front?: boolean }[] = [
  { src: "mountains.webp", srcTop: 379, top: 0.27, bottom: 0.6, speed: 0.06 },
  { src: "hills.webp", srcTop: 358, top: 0.36, bottom: 0.74, speed: 0.25 },
  { src: "meadow.webp", srcTop: 406, top: 0.55, bottom: 1.0, speed: 1.0, ground: true },
  { src: "flowers.webp", srcTop: 449, top: 0.84, bottom: 1.06, speed: 1.55, front: true },
];
const SKY = { src: "sky.webp", sunX: 1400, sunY: 570, scale: 1.45, placeSunX: 0.7, placeSunY: 0.295 };
const PATH_ROW = 566; // row in meadow.webp where paws touch the path
const PETS = {
  // one full stride each, motion interpolated to 48 fps
  dog: { src: "dog-run.webp", frames: 40, cols: 8, frameW: 512, frameH: 292, feetY: 0.9666 },
  cat: { src: "cat-run.webp", frames: 38, cols: 8, frameW: 512, frameH: 270, feetY: 0.9664 },
};
const NATURAL_FPS = 48;
const PACE = 0.5; // 1 = video speed. Lower = calmer run
const STRIDE = 1.1; // ground covered per run cycle, in pet widths

/* Phones get half size art; desktops get sprites at three quarters of the original. */
function artSet() {
  const small = typeof window !== "undefined" && window.innerWidth < 768;
  return { base: small ? "/hero/m/" : "/hero/", spriteScale: small ? 0.5 : 0.75 };
}

type Pet = (typeof PETS)["dog"] & { img: HTMLImageElement; w: number; h: number; cx: number; feet: number; fps: number; phase: number };

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

/** Pre-render a layer at display size as [image | mirrored image] so it tiles with no seam. */
function bakeTile(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * 2);
  c.height = Math.ceil(h);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, w, h);
  g.save();
  g.translate(w * 2, 0);
  g.scale(-1, 1);
  g.drawImage(img, 0, 0, w, h);
  g.restore();
  return c;
}

function MeadowScene({ playing }: { playing: boolean }) {
  // hint the browser to fetch the scenery right away
  preload("/hero/sky.webp", { as: "image", fetchPriority: "high" });
  const rootRef = useRef<HTMLDivElement>(null);
  const playingRef = useRef(playing);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let cancelled = false;
    let W = 0;
    let H = 0;
    let DPR = 1;
    let distance = 0;
    let petClock = 0;
    let last = 0;
    let raf = 0;
    let visible = true;
    let lastFrames = "";
    let images: { sky: HTMLImageElement; layers: HTMLImageElement[]; dog?: HTMLImageElement; cat?: HTMLImageElement } | null = null;
    const { base, spriteScale } = artSet();

    // Each layer is a strip of pre-painted tiles that the GPU slides sideways: no repaint per frame.
    let strips: { el: HTMLDivElement; period: number; speed: number }[] = [];
    // The pets get their own small canvas, redrawn only when a new run frame is due.
    let pets: Pet[] = [];
    let petCanvas: HTMLCanvasElement | null = null;
    let petCtx: CanvasRenderingContext2D | null = null;
    let petBox = { x: 0, y: 0, w: 0, h: 0 };
    let groundSpeed = 0;

    const drawPets = (force = false) => {
      if (!petCtx) return;
      const frames = pets.map((p) => Math.floor((petClock + p.phase) * p.fps) % p.frames).join(",");
      if (!force && frames === lastFrames) return;
      lastFrames = frames;
      petCtx.clearRect(0, 0, petBox.w, petBox.h);
      for (const p of pets) {
        const frame = Math.floor((petClock + p.phase) * p.fps) % p.frames;
        const sx = (frame % p.cols) * p.frameW;
        const sy = Math.floor(frame / p.cols) * p.frameH;
        const cx = p.cx - petBox.x;
        const feet = p.feet - petBox.y;
        petCtx.save();
        petCtx.translate(cx, feet);
        petCtx.scale(1, 0.16);
        const g = petCtx.createRadialGradient(0, 0, 0, 0, 0, p.w * 0.42);
        g.addColorStop(0, "rgba(70, 45, 30, 0.38)");
        g.addColorStop(1, "rgba(70, 45, 30, 0)");
        petCtx.fillStyle = g;
        petCtx.beginPath();
        petCtx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
        petCtx.fill();
        petCtx.restore();
        petCtx.drawImage(p.img, sx, sy, p.frameW, p.frameH, cx - p.w / 2, feet - p.h * p.feetY, p.w, p.h);
      }
    };

    const place = () => {
      for (const s of strips) {
        const x = -((distance * s.speed) % s.period);
        s.el.style.transform = `translate3d(${x}px,0,0)`;
      }
      drawPets();
    };

    const build = () => {
      if (!images) return;
      const imgs = images;
      const r = root.getBoundingClientRect();
      W = r.width;
      H = r.height;
      DPR = Math.min(window.devicePixelRatio || 1, 1.5);
      root.replaceChildren();
      strips = [];

      // Sky: a still image, positioned so the sun sits where the composition wants it.
      const skyS = (SKY.scale * H) / SOURCE_H;
      const sky = imgs.sky.cloneNode() as HTMLImageElement;
      sky.alt = "";
      Object.assign(sky.style, {
        position: "absolute",
        left: `${W * SKY.placeSunX - SKY.sunX * skyS}px`,
        top: `${H * SKY.placeSunY - SKY.sunY * skyS}px`,
        width: `${SOURCE_W * skyS}px`,
        height: `${SOURCE_H * skyS}px`,
        maxWidth: "none",
      });
      root.appendChild(sky);

      const px = (v: number) => v * H;
      const baked = LAYERS.map((l, i) => {
        const s = (px(l.bottom) - px(l.top)) / (SOURCE_H - l.srcTop);
        return { ...l, s, y: px(l.top) - l.srcTop * s, w: SOURCE_W * s, h: SOURCE_H * s, img: imgs.layers[i] };
      });
      const ground = baked.find((l) => l.ground)!;
      const pathY = ground.y + PATH_ROW * ground.s;

      const dogW = Math.min(H * 0.34, W * 0.5);
      const catW = dogW * 0.74;
      const dogFps = NATURAL_FPS * PACE;
      groundSpeed = (STRIDE * dogW) / (PETS.dog.frames / dogFps);
      const catFps = (PETS.cat.frames * groundSpeed) / (STRIDE * catW);
      const dogX = W * (W < 700 ? 0.42 : 0.4);
      const sc = (pet: (typeof PETS)["dog"]) => ({ ...pet, frameW: pet.frameW * spriteScale, frameH: pet.frameH * spriteScale });
      pets = !imgs.dog || !imgs.cat ? [] : [
        { ...sc(PETS.cat), img: imgs.cat, w: catW, h: (catW * PETS.cat.frameH) / PETS.cat.frameW, cx: dogX + dogW * 0.3, feet: pathY - H * 0.05, fps: catFps, phase: 0.37 },
        { ...sc(PETS.dog), img: imgs.dog, w: dogW, h: (dogW * PETS.dog.frameH) / PETS.dog.frameW, cx: dogX, feet: pathY + H * 0.01, fps: dogFps, phase: 0 },
      ];

      const addStrip = (l: (typeof baked)[number]) => {
        const tile = bakeTile(l.img, l.w * DPR, l.h * DPR);
        const period = l.w * 2;
        const strip = document.createElement("div");
        Object.assign(strip.style, {
          position: "absolute",
          left: "0",
          top: `${l.y}px`,
          height: `${l.h}px`,
          display: "flex",
          willChange: "transform",
        });
        const copies = Math.ceil(W / period) + 1;
        for (let i = 0; i < copies; i++) {
          const c = i === 0 ? tile : (tile.cloneNode() as HTMLCanvasElement);
          if (i > 0) c.getContext("2d")!.drawImage(tile, 0, 0);
          Object.assign(c.style, { width: `${period}px`, height: `${l.h}px`, flex: "none", display: "block" });
          strip.appendChild(c);
        }
        root.appendChild(strip);
        strips.push({ el: strip, period, speed: l.speed });
      };

      for (const l of baked) if (!l.front) addStrip(l);

      if (pets.length) {
        // pet canvas covers just the running pair
        const minX = Math.min(...pets.map((p) => p.cx - p.w / 2)) - 10;
        const maxX = Math.max(...pets.map((p) => p.cx + p.w / 2)) + 10;
        const minY = Math.min(...pets.map((p) => p.feet - p.h * p.feetY)) - 10;
        const maxY = Math.max(...pets.map((p) => p.feet + p.w * 0.08)) + 10;
        petBox = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
        petCanvas = document.createElement("canvas");
        petCanvas.width = Math.round(petBox.w * DPR);
        petCanvas.height = Math.round(petBox.h * DPR);
        Object.assign(petCanvas.style, { position: "absolute", left: `${petBox.x}px`, top: `${petBox.y}px`, width: `${petBox.w}px`, height: `${petBox.h}px` });
        petCtx = petCanvas.getContext("2d");
        petCtx?.setTransform(DPR, 0, 0, DPR, 0, 0);
        root.appendChild(petCanvas);
      } else {
        petCtx = null;
      }
      for (const l of baked) if (l.front) addStrip(l);
      place();
      drawPets(true);
    };

    const tick = (t: number) => {
      raf = 0;
      if (cancelled || !visible) return;
      const dt = Math.min((t - (last || t)) / 1000, 0.05);
      last = t;
      if (playingRef.current) {
        distance += groundSpeed * dt;
        petClock += dt;
        place();
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf && visible) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !document.hidden;
      if (visible) start();
    });
    const onVis = () => {
      visible = !document.hidden;
      if (visible) start();
    };

    // Scenery first (small files), so the meadow shows almost at once; the running pair joins when ready.
    Promise.all([load(base + SKY.src), ...LAYERS.map((l) => load(base + l.src))]).then(([sky, ...layers]) => {
      if (cancelled) return;
      images = { sky, layers };
      build();
      root.dataset.ready = "true";
      io.observe(root);
      document.addEventListener("visibilitychange", onVis);
      start();
      Promise.all([load(base + PETS.dog.src), load(base + PETS.cat.src)]).then(([dog, cat]) => {
        if (cancelled || !images) return;
        images.dog = dog;
        images.cat = cat;
        build();
      });
    });

    let rt: ReturnType<typeof setTimeout>;
    let lastW = window.innerWidth;
    const onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        // ignore the height jitter mobile browsers cause while scrolling
        if (window.innerWidth === lastW && Math.abs(root.getBoundingClientRect().height - H) < 80) return;
        lastW = window.innerWidth;
        build();
      }, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden opacity-0 transition-opacity duration-1000 data-[ready=true]:opacity-100"
    />
  );
}

/** Home hero: a golden retriever and a ginger cat running forever through a sunset meadow. */
export function HomeHero() {
  // People who ask their device for less motion get a still scene.
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPlaying(!e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return (
    <section
      className="relative isolate h-[100svh] min-h-[600px] overflow-hidden"
      aria-label="Introduction"
      style={{ background: "url(/hero/sky.webp) 70% 35% / cover no-repeat, linear-gradient(180deg, #f6b47a 0%, #f4a978 40%, #c9a0c0 62%, #8fb36a 100%)" }}
    >
      <MeadowScene playing={playing} />

      {/* soft light behind the copy so it reads on any frame */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[55%]"
        style={{ background: "radial-gradient(60% 70% at 50% 25%, rgba(255,240,220,0.4), transparent 70%)" }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-4xl px-6 pt-[clamp(92px,12vh,140px)] text-center">
        <h1>
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
            className="block caption-1 uppercase tracking-[0.2em] text-ink-soft"
          >
            An online pet memorial
          </motion.span>
          <motion.span
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, ease, delay: 0.1 }}
            className="mt-3 block display-4 text-ink md:display-2"
          >
            Forever running free.
          </motion.span>
        </h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease, delay: 0.3 }}
          className="mx-auto mt-4 max-w-[520px] body-3 text-ink-soft md:title-2"
          style={{ textShadow: "0 1px 14px rgba(255,236,214,0.9)" }}
        >
          Create a free online memorial for your dog or cat. Add a memorial video, a picture book for the children and a garden friends can visit.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease, delay: 0.45 }}
          className="mt-7 flex flex-wrap justify-center gap-3"
        >
          <Link
            href="/#waitlist"
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 button-md text-cream shadow-[0_12px_30px_rgba(58,34,69,0.3)] transition-all duration-300 ease-[var(--ease-soft)] hover:-translate-y-px hover:bg-ink-deep active:scale-[0.98]"
          >
            Create a memorial
            <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
          <Link
            href="/how-it-works"
            className="inline-flex h-12 items-center rounded-full bg-cream/70 px-6 button-md text-ink transition-all duration-300 ease-[var(--ease-soft)] hover:bg-cream/90 active:scale-[0.98]"
          >
            See how it works
          </Link>
        </motion.div>
      </div>

    </section>
  );
}
