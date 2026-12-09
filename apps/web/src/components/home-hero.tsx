"use client";

import Link from "next/link";
import { ArrowRight, Check } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";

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
    // the still poster is already on screen, so the moving scenery never competes with it
    i.fetchPriority = "low";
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

    // Scenery first, the running pair after. All of it waits until the page itself has loaded,
    // because the still poster already shows the same meadow.
    const begin = () => Promise.all([load(base + SKY.src), ...LAYERS.map((l) => load(base + l.src))]).then(([sky, ...layers]) => {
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
    const idle = (fn: () => void) => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 1500 });
      else setTimeout(fn, 200);
    };
    if (document.readyState === "complete") idle(begin);
    else window.addEventListener("load", () => idle(begin), { once: true });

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

const POSTER_D = "/home/hero-1600.webp";
const POSTER_SET = "/home/hero-1024.webp 1024w, /home/hero-1600.webp 1600w";
const POSTER_M = "/home/hero-m.webp";
/* 32 by 18 pixel versions of the posters, inlined, so the colours are there with the first byte of HTML */
const TINY_D =
  "data:image/webp;base64,UklGRtoAAABXRUJQVlA4IM4AAACwBQCdASogABIAPuVgpk2pJaOiMAwBIByJbACdMzQkm43bSALWG2KtZvTsY6Tn0yRrq6IqacAA/lMPKZbM2jXtgXBrGWdtHmuiXTmn+DAHjTpwdhb541MqktxV3diL3YCurss0EK44UoK4LLXOGEBFYZG23xDnduQs0BN2AbHajqo7/IUeOxEZHID/B2+2qJ6H0hWe17dt8INndGORKn4bBxWr/33RrqYkiV32gWicDMfAdJFemtc/PbxBlqFrIUMpYPul9MP/3F8IskAAAA==";
const TINY_M =
  "data:image/webp;base64,UklGRuIAAABXRUJQVlA4INYAAAAQBgCdASoQACMAPu1srlCppaQiqqgBMB2JbACdMoRwN6rTHdrP0AAhD+9B3vGs6Hu7w1CIWrbeH4AA/u/BGVQqngm03wQROG2NXKXR/3v8UruU70LMT9tFxT3XOl/+mVP4wN/jv/nwD4/0Eqn/z/x/z5ELD/j3laA06dj1p4u2H/XwWmeqzjbAlt/ia6Ln2XogA0fAaErqxyTav87jbEFcDYQblTyOK2Hk4r+jpcpXjEGjy60cNX/QA4Vsr4od9T3kD63tViwiM/mN/lzUQroJ+/kAAAAA";

const trust = ["Free to start", "Private until you share it", "About two minutes"];

/** Home hero: a golden retriever and a ginger cat running forever through a sunset meadow.
    A still of the same meadow paints first; the moving scene fades in over it once the page has loaded. */
export function HomeHero() {
  preload(POSTER_D, { as: "image", imageSrcSet: POSTER_SET, imageSizes: "100vw", fetchPriority: "high", media: "(min-width: 768px)" });
  preload(POSTER_M, { as: "image", fetchPriority: "high", media: "(max-width: 767.98px)" });
  // People who ask their device for less motion keep the still.
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPlaying(!e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return (
    <section
      className="relative isolate h-[100svh] min-h-[620px] overflow-hidden bg-[#f4a978] bg-cover bg-center [background-image:var(--tiny-m)] md:[background-image:var(--tiny-d)]"
      aria-label="Introduction"
      style={{ "--tiny-d": `url(${TINY_D})`, "--tiny-m": `url(${TINY_M})` } as React.CSSProperties}
    >
      <picture>
        <source media="(max-width: 767.98px)" srcSet={POSTER_M} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={POSTER_D}
          srcSet={POSTER_SET}
          sizes="100vw"
          alt=""
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      {playing ? <MeadowScene playing /> : null}

      {/* soft light behind the copy so it reads on any frame */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[60%]"
        style={{ background: "radial-gradient(70% 70% at 50% 25%, rgba(255,240,220,0.6), transparent 72%)" }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-4xl px-6 pt-[clamp(96px,13vh,150px)] text-center">
        <h1>
          <span className="hero-in block caption-1 uppercase tracking-[0.2em] text-ink-soft">An online pet memorial</span>
          <span className="hero-in mt-3 block text-balance display-4 text-ink [animation-delay:80ms] md:display-2">Forever running free.</span>
        </h1>
        <p
          className="hero-in mx-auto mt-5 max-w-[540px] text-pretty body-3 text-ink [animation-delay:160ms] md:title-2 md:text-ink-soft"
          style={{ textShadow: "0 1px 14px rgba(255,236,214,0.9)" }}
        >
          A free memorial page for your dog or cat, with a garden friends can visit, a short film and a picture book for the children.
        </p>
        <div className="hero-in mt-8 flex flex-col items-center justify-center gap-3 [animation-delay:240ms] sm:flex-row">
          <Link
            href="/create"
            className="group inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-ink px-6 button-md text-cream shadow-[0_12px_30px_rgba(58,34,69,0.3)] transition-[transform,background-color] duration-300 ease-[var(--ease-soft)] hover:-translate-y-px hover:bg-ink-deep active:scale-[0.98] sm:w-auto"
          >
            Create a free memorial
            <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
          <Link
            href="/m/maple-example"
            className="inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-cream/80 px-6 button-md text-ink backdrop-blur-sm transition-colors duration-300 hover:bg-cream active:scale-[0.98] sm:w-auto"
          >
            Visit an example garden
          </Link>
        </div>
        <ul className="hero-in mx-auto mt-6 hidden sm:inline-flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 rounded-full bg-cream/60 px-5 py-2 backdrop-blur-sm [animation-delay:320ms]" aria-label="What to expect">
          {trust.map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5 caption-1 text-ink">
              <Check aria-hidden weight="bold" className="h-3.5 w-3.5 text-sage-deep" />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
