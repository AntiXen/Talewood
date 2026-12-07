"use client";

/* The memorial garden in 2.5D. Painted sprites stand in a small 3D world under one big tree and are
   drawn with a hand rolled perspective camera on a single canvas: no 3D library, so it stays light on
   phones. Visitors drag to walk around the tree (about 25 degrees either way), tilt to look down,
   and zoom with the buttons. Placement is deterministic, so a garden always looks the same and only
   grows. Without JavaScript the painted backdrop still shows. */

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, MagnifyingGlassMinus, MagnifyingGlassPlus } from "@phosphor-icons/react";
import { bloomStage, centerpieceById, flowerVariants, giftByKind, type Season } from "@/content/gifts";
import manifest from "./manifest.json";

export type SceneGift = { id: string; kind: string; variant: string | null; giver_name: string; note: string | null; created_at: string };

const BASE = "/garden/";
const SIZES = manifest as Record<string, { w: number; h: number }>;

/* ---------- helpers ---------- */

/** Small deterministic hash of a string to [0, 1). */
function rand(seed: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const cache = new Map<string, HTMLImageElement>();
function load(name: string, onReady: () => void): HTMLImageElement {
  let img = cache.get(name);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = `${BASE}${name}.webp`;
    cache.set(name, img);
  }
  if (!img.complete) img.addEventListener("load", onReady, { once: true });
  return img;
}

/** Soft round sprite used for ground shadows and for glows. */
function radial(stops: [number, string][], size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Where the flame or glow sits on each light sprite, as a fraction of its box. */
const FLAMES: Record<string, { x: number; y: number; r: number }> = {
  candle: { x: 0.5, y: 0.09, r: 0.55 },
  tealight: { x: 0.47, y: 0.67, r: 0.45 },
  porchlight: { x: 0.72, y: 0.7, r: 0.6 },
  cake: { x: 0.5, y: 0.08, r: 0.35 },
  skylantern: { x: 0.5, y: 0.62, r: 0.9 },
  "cp-pebble": { x: 0.5, y: 0.36, r: 0.18 },
};

/** Things that float rather than stand. Height above ground in garden metres. */
const FLOAT: Record<string, number> = { butterflies: 1.0, skylantern: 3.2 };

/* ---------- placement ---------- */

type Placed = {
  id: string;
  sprite: string;
  x: number;
  z: number;
  y: number; // lift above ground
  h: number; // height in metres
  w: number; // width in metres
  flip: boolean;
  gift: SceneGift | null;
};

const TREE_Z = -1.7;

function spriteFor(g: SceneGift, now: number): { sprite: string; h: number } | null {
  const def = giftByKind(g.kind);
  if (!def) return null;
  if (g.kind === "flower") {
    const v = flowerVariants.find((f) => f.id === g.variant)?.id ?? "rose";
    const stage = bloomStage(g.created_at, now);
    const name = `flower-${v}-${stage}`;
    // flowers share one scale so they visibly grow from stage to stage
    return { sprite: name, h: (SIZES[name]?.h ?? 200) * 0.0026 };
  }
  return { sprite: def.sprite, h: def.size };
}

function place(gifts: SceneGift[], now: number): Placed[] {
  const out: Placed[] = [];
  const sorted = [...gifts].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const crowd = Math.max(0, sorted.length - 40) / 120; // the garden spreads out as it fills
  for (const g of sorted) {
    const s = spriteFor(g, now);
    if (!s) continue;
    const size = SIZES[s.sprite] ?? { w: 1, h: 1 };
    const w = (s.h * size.w) / size.h;
    const big = s.h >= 0.85;
    const floating = s.sprite in FLOAT;
    let best: { x: number; z: number; score: number } | null = null;
    for (let t = 0; t < 24; t++) {
      const r0 = big ? 2.7 : 1.45;
      const r1 = (big ? 4.4 : 3.3) + crowd * 2.2 + t * 0.05;
      const r = r0 + (r1 - r0) * Math.sqrt(rand(g.id, t * 2 + 1));
      const spread = big ? 2.0 : 2.25; // radians each side of the front
      const a = (rand(g.id, t * 2 + 2) * 2 - 1) * spread;
      const x = Math.sin(a) * r * 1.15;
      const z = Math.cos(a) * r * 0.8 + 0.15;
      if (floating) {
        best = { x, z: z - 1.2, score: 0 };
        break;
      }
      // keep clear of the trunk and of each other
      let score = 0;
      if (Math.hypot(x, z - TREE_Z) < 1.3) score += 5;
      for (const p of out) {
        if (p.y > 0) continue;
        const d = Math.hypot(p.x - x, (p.z - z) * 1.4);
        const need = (p.w + w) * 0.42;
        if (d < need) score += (need - d) / need + 0.2;
      }
      if (!best || score < best.score) best = { x, z, score };
      if (score === 0) break;
    }
    const y = floating ? FLOAT[s.sprite] + rand(g.id, 99) * 0.6 : 0;
    out.push({ id: g.id, sprite: s.sprite, x: best!.x, z: best!.z, y, h: s.h, w, flip: rand(g.id, 7) < 0.5 && g.kind !== "porchlight", gift: g });
  }
  return out;
}

/* ---------- camera ---------- */

type Cam = { yaw: number; pitch: number; dist: number };
const LIMITS = { yaw: 0.46, pitchMin: 0.13, pitchMax: 0.33, distMin: 5.2, distMax: 13 };
const HOME: Cam = { yaw: 0, pitch: 0.2, dist: 8.6 };
/** Tall phone screens see less to the sides, so the camera starts further back. */
const homeFor = (w: number, h: number): Cam => ({ ...HOME, dist: w / h < 1.2 ? 10.2 : HOME.dist });
const TARGET = { x: 0, y: 1.0, z: -0.4 };

function makeProjector(cam: Cam, W: number, H: number) {
  const cp = Math.cos(cam.pitch);
  const cx = TARGET.x + Math.sin(cam.yaw) * cp * cam.dist;
  const cy = TARGET.y + Math.sin(cam.pitch) * cam.dist;
  const cz = TARGET.z + Math.cos(cam.yaw) * cp * cam.dist;
  // forward, right and up vectors
  let fx = TARGET.x - cx, fy = TARGET.y - cy, fz = TARGET.z - cz;
  const fl = Math.hypot(fx, fy, fz);
  fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, rz = fx; // cross(f, up) with up = (0,1,0)
  const rl = Math.hypot(rx, rz);
  rx /= rl; rz /= rl;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const focal = Math.min(H * 1.12, W * 1.02);
  const ox = W / 2;
  const oy = H * (W / H < 1.2 ? 0.56 : 0.6);
  return {
    focal,
    horizon: oy - focal * Math.tan(cam.pitch),
    project(x: number, y: number, z: number) {
      const vx = x - cx, vy = y - cy, vz = z - cz;
      const depth = vx * fx + vy * fy + vz * fz;
      const sx = vx * rx + vz * rz;
      const sy = vx * ux + vy * uy + vz * uz;
      return { x: ox + (focal * sx) / depth, y: oy - (focal * sy) / depth, depth, k: focal / depth };
    },
  };
}

/* ---------- particles for each season ---------- */

type Mote = { x: number; y: number; s: number; v: number; ph: number };
const MOTE_STYLE: Record<Season, { color: string; count: number; fall: number }> = {
  winter: { color: "rgba(255,255,255,0.9)", count: 70, fall: 26 },
  spring: { color: "rgba(246,182,200,0.85)", count: 26, fall: 14 },
  autumn: { color: "rgba(214,120,48,0.85)", count: 18, fall: 18 },
  summer: { color: "rgba(255,240,190,0.7)", count: 22, fall: -4 },
};

/* ---------- component ---------- */

export function GardenWorld({
  gifts,
  season,
  petName,
  centerpiece,
  resting = false,
  highlightId = null,
}: {
  gifts: SceneGift[];
  season: Season;
  petName: string;
  centerpiece: string;
  resting?: boolean;
  highlightId?: string | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Cam>({ ...HOME });
  const goal = useRef<Cam>({ ...HOME });
  const dirty = useRef(true);
  const hits = useRef<{ x: number; y: number; w: number; h: number; p: Placed }[]>([]);
  const [tip, setTip] = useState<{ x: number; y: number; text: string; sub: string } | null>(null);
  const [ready, setReady] = useState(false);
  const placedRef = useRef<Placed[]>([]);
  const highlight = useRef<string | null>(null);

  useEffect(() => {
    placedRef.current = place(gifts, Date.now());
    dirty.current = true;
  }, [gifts]);

  // turn toward a gift that was just left, so the visitor sees it land
  useEffect(() => {
    highlight.current = highlightId;
    const p = placedRef.current.find((q) => q.id === highlightId);
    if (p) {
      goal.current.yaw = Math.max(-LIMITS.yaw, Math.min(LIMITS.yaw, Math.atan2(p.x, p.z + 4) * 0.9));
      goal.current.dist = 7.2;
    }
    dirty.current = true;
  }, [highlightId]);

  const zoom = useCallback((f: number) => {
    goal.current.dist = Math.max(LIMITS.distMin, Math.min(LIMITS.distMax, goal.current.dist * f));
  }, []);
  const home = useRef<Cam>({ ...HOME });
  const reset = useCallback(() => {
    goal.current = { ...home.current };
  }, []);

  useEffect(() => {
    const el = canvas.current!;
    const box = wrap.current!;
    const ctx = el.getContext("2d", { alpha: false })!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shadow = radial([[0, "rgba(40,30,20,0.42)"], [0.55, "rgba(40,30,20,0.18)"], [1, "rgba(40,30,20,0)"]]);
    const glow = radial([[0, "rgba(255,214,140,0.95)"], [0.25, "rgba(255,190,110,0.45)"], [1, "rgba(255,170,90,0)"]]);
    const ring = radial([[0, "rgba(255,240,200,0)"], [0.62, "rgba(255,240,200,0)"], [0.78, "rgba(255,236,190,0.75)"], [1, "rgba(255,236,190,0)"]]);
    const cp = centerpieceById(centerpiece);
    let W = 0, H = 0, dpr = 1, raf = 0, visible = true, lastDraw = 0;
    let motes: Mote[] = [];
    const style = MOTE_STYLE[season];
    const onReady = () => {
      dirty.current = true;
    };

    const mobile = () => W < 700;
    const backdrop = () => load(`scene-${season}${mobile() ? "-m" : ""}`, onReady);

    function resize() {
      const r = box.getBoundingClientRect();
      W = Math.round(r.width);
      H = Math.round(r.height);
      dpr = Math.min(window.devicePixelRatio || 1, mobile() ? 1.75 : 2);
      const nh = homeFor(W, H);
      if (nh.dist !== home.current.dist) {
        home.current = nh;
        goal.current.dist = nh.dist;
        cam.current.dist = nh.dist;
      }
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
      motes = Array.from({ length: Math.round(style.count * (mobile() ? 0.6 : 1)) }, (_, i) => ({
        x: rand(`m${i}`, 1) * W,
        y: rand(`m${i}`, 2) * H,
        s: 1 + rand(`m${i}`, 3) * 2.2,
        v: 0.6 + rand(`m${i}`, 4),
        ph: rand(`m${i}`, 5) * 6.28,
      }));
      dirty.current = true;
    }

    function draw(t: number) {
      const c = cam.current;
      const g = goal.current;
      // ease toward the goal, plus a slow idle sway
      const sway = reduce || dragging ? 0 : Math.sin(t / 7000) * 0.05;
      const ease = reduce ? 1 : 0.12;
      c.yaw += (g.yaw + sway + tilt - c.yaw) * ease;
      c.pitch += (g.pitch - c.pitch) * ease;
      c.dist += (g.dist - c.dist) * ease;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const P = makeProjector(c, W, H);

      // painted backdrop, locked to the horizon and moving less than the garden (it is far away)
      const bg = backdrop();
      if (bg.complete && bg.naturalWidth) {
        const iw = bg.naturalWidth, ih = bg.naturalHeight;
        const hy = 0.4 * ih; // the fence line in the paintings
        const par = -c.yaw * P.focal * 0.32;
        const zoomK = Math.pow(home.current.dist / c.dist, 0.3);
        let s = Math.max(W / iw, H / ih) * 1.2 * zoomK;
        s = Math.max(s, P.horizon / hy, (H - P.horizon) / (ih - hy), (W + Math.abs(par) * 2) / iw);
        const left = (W - iw * s) / 2 + par;
        const top = P.horizon - hy * s;
        ctx.drawImage(bg, left, top, iw * s, ih * s);
      } else {
        ctx.fillStyle = "#cfe0c4";
        ctx.fillRect(0, 0, W, H);
      }

      // gather everything that stands in the garden
      type D = { depth: number; fn: () => void };
      const list: D[] = [];
      const hitList: typeof hits.current = [];
      const shadows: (() => void)[] = [];

      const stand = (name: string, x: number, y: number, z: number, hm: number, flip: boolean, p: Placed | null, after?: (sx: number, sy: number, sw: number, sh: number) => void) => {
        const img = load(name, onReady);
        if (!img.complete || !img.naturalWidth) return;
        const base = P.project(x, y, z);
        if (base.depth < 0.5) return;
        const sh = hm * base.k;
        const sw = (sh * img.naturalWidth) / img.naturalHeight;
        let bob = 0;
        if (name in FLOAT && !reduce) bob = Math.sin(t / 900 + x * 3) * sh * 0.06;
        const sx = base.x - sw / 2;
        const sy = base.y - sh + bob;
        if (sx > W + 50 || sx + sw < -50) return;
        // soft contact shadow on the ground
        const ground = P.project(x, 0, z);
        const shw = sw * (name in FLOAT ? 0.5 : 0.95);
        shadows.push(() => {
          ctx.globalAlpha = name in FLOAT ? 0.35 : 1;
          ctx.drawImage(shadow, ground.x - shw / 2, ground.y - shw * 0.14, shw, shw * 0.28);
          ctx.globalAlpha = 1;
        });
        list.push({
          depth: base.depth,
          fn: () => {
            if (p && p.id === highlight.current && !reduce) {
              const pulse = 0.6 + Math.sin(t / 380) * 0.4;
              ctx.globalAlpha = pulse;
              ctx.drawImage(ring, ground.x - sw * 0.9, ground.y - sw * 0.26, sw * 1.8, sw * 0.52);
              ctx.globalAlpha = 1;
            }
            if (name === "butterflies" && !reduce) {
              // three wings flutter: squash horizontally around the centre
              const f = 0.75 + Math.abs(Math.sin(t / 160 + x)) * 0.25;
              ctx.save();
              ctx.translate(sx + sw / 2, 0);
              ctx.scale(f * (flip ? -1 : 1), 1);
              ctx.drawImage(img, -sw / 2, sy, sw, sh);
              ctx.restore();
            } else if (flip) {
              ctx.save();
              ctx.translate(sx + sw, sy);
              ctx.scale(-1, 1);
              ctx.drawImage(img, 0, 0, sw, sh);
              ctx.restore();
            } else ctx.drawImage(img, sx, sy, sw, sh);
            after?.(sx, sy, sw, sh);
            const fl = FLAMES[name];
            if (fl) {
              const flick = reduce ? 0.85 : 0.75 + Math.sin(t / 110 + x * 9) * 0.1 + Math.sin(t / 47 + z * 5) * 0.08;
              const fx = flip ? sx + sw * (1 - fl.x) : sx + sw * fl.x;
              const r = sw * fl.r * (0.9 + flick * 0.2);
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha = flick * 0.8;
              ctx.drawImage(glow, fx - r, sy + sh * fl.y - r, r * 2, r * 2);
              ctx.globalAlpha = 1;
              ctx.globalCompositeOperation = "source-over";
            }
          },
        });
        if (p) hitList.push({ x: sx, y: sy, w: sw, h: sh, p });
      };

      stand(`tree-${season}`, 0, 0, TREE_Z, 7.2, false, null);
      stand(`cp-${cp.id}`, 0, 0, 0.1, 1.85, false, null, (sx, sy, sw, sh) => {
        if (!cp.plaque) return;
        const q = cp.plaque;
        ctx.save();
        ctx.translate(sx + sw * q.x, sy + sh * q.y);
        ctx.rotate(q.rot);
        let size = sw * q.w * 0.26;
        ctx.font = `500 ${size}px Fraunces, Georgia, serif`;
        const tw = ctx.measureText(petName).width;
        if (tw > sw * q.w * 0.86) {
          size *= (sw * q.w * 0.86) / tw;
          ctx.font = `500 ${size}px Fraunces, Georgia, serif`;
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = q.light;
        ctx.fillText(petName, 0, size * 0.06);
        ctx.fillStyle = q.ink;
        ctx.globalAlpha = 0.85;
        ctx.fillText(petName, 0, 0);
        ctx.restore();
      });
      // narrow screens pull the garden in a little so nothing falls off the sides
      const squeeze = W / H < 1.2 ? 0.74 : 1;
      for (const p of placedRef.current) stand(p.sprite, p.x * squeeze, p.y, p.z, p.h, p.flip, p);

      for (const s of shadows) s();
      list.sort((a, b) => b.depth - a.depth);
      for (const d of list) d.fn();
      hits.current = hitList.reverse();

      // weather: snow, petals, leaves or summer light motes
      if (!reduce) {
        ctx.fillStyle = style.color;
        const dt = Math.min(64, t - lastDraw) / 1000;
        for (const m of motes) {
          m.y += style.fall * m.v * dt;
          m.x += Math.sin(t / 1300 + m.ph) * 0.3 - c.yaw * 0;
          if (m.y > H + 6) m.y = -6;
          if (m.y < -6) m.y = H + 6;
          if (season === "summer") ctx.globalAlpha = 0.35 + Math.sin(t / 600 + m.ph) * 0.35;
          ctx.beginPath();
          if (season === "autumn" || season === "spring") ctx.ellipse(m.x, m.y, m.s * 1.6, m.s, m.ph + t / 900, 0, 6.283);
          else ctx.arc(m.x, m.y, m.s, 0, 6.283);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (resting) {
        ctx.fillStyle = "rgba(58,34,69,0.18)";
        ctx.fillRect(0, 0, W, H);
      }
      lastDraw = t;
    }

    function frame(t: number) {
      raf = 0;
      if (!visible || document.hidden) return;
      const c = cam.current, g = goal.current;
      const moving = Math.abs(c.yaw - g.yaw) + Math.abs(c.pitch - g.pitch) + Math.abs(c.dist - g.dist) > 0.0005;
      // animate continuously unless reduced motion is on and nothing moves
      if (!reduce || moving || dirty.current) {
        draw(t);
        dirty.current = false;
        if (!ready) setReady(true);
      }
      if (!reduce || moving) raf = requestAnimationFrame(frame);
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    /* ---- input ---- */
    let dragging = false;
    let moved = 0;
    let sx0 = 0, sy0 = 0, yaw0 = 0, pitch0 = 0;
    let tilt = 0;
    function down(e: PointerEvent) {
      dragging = true;
      moved = 0;
      sx0 = e.clientX;
      sy0 = e.clientY;
      yaw0 = goal.current.yaw;
      pitch0 = goal.current.pitch;
      el.setPointerCapture(e.pointerId);
      setTip(null);
    }
    function move(e: PointerEvent) {
      if (!dragging) return;
      const dx = e.clientX - sx0, dy = e.clientY - sy0;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      goal.current.yaw = Math.max(-LIMITS.yaw, Math.min(LIMITS.yaw, yaw0 - dx * 0.0042));
      if (e.pointerType === "mouse") goal.current.pitch = Math.max(LIMITS.pitchMin, Math.min(LIMITS.pitchMax, pitch0 + dy * 0.0016));
      kick();
    }
    function up(e: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      if (moved < 6) {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        const hit = hits.current.find((h) => x >= h.x + h.w * 0.15 && x <= h.x + h.w * 0.85 && y >= h.y + h.h * 0.1 && y <= h.y + h.h);
        const g = hit?.p.gift;
        if (g) {
          const def = giftByKind(g.kind);
          const what = g.kind === "flower" ? `A ${(flowerVariants.find((f) => f.id === g.variant)?.label ?? "flower").toLowerCase()}` : (def?.label ?? "A gift");
          setTip({ x: hit.x + hit.w / 2, y: hit.y, text: `${what} from ${g.giver_name}`, sub: g.note ?? "" });
        } else setTip(null);
      }
    }
    function orient(e: DeviceOrientationEvent) {
      if (e.gamma == null) return;
      tilt = Math.max(-0.12, Math.min(0.12, (e.gamma / 45) * 0.12));
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    if (!reduce && "ontouchstart" in window) window.addEventListener("deviceorientation", orient);

    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });
    ro.observe(box);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) kick();
    }, { rootMargin: "120px" });
    io.observe(box);
    const vis = () => !document.hidden && kick();
    document.addEventListener("visibilitychange", vis);
    resize();
    // goal changes from the buttons and from new gifts need a frame too
    const poke = window.setInterval(() => {
      if (dirty.current || reduce) kick();
    }, 250);
    kick();

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(poke);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("deviceorientation", orient);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season, centerpiece, petName, resting]);

  const btn = "grid h-10 w-10 place-items-center rounded-full bg-cream/85 text-ink shadow-[0_6px_18px_rgba(58,34,69,0.18)] backdrop-blur-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  return (
    <div ref={wrap} className="relative aspect-square w-full select-none overflow-hidden bg-[#cfe0c4] sm:aspect-[16/9]">
      {/* painted backdrop for first paint and for visitors without JavaScript */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${BASE}scene-${season}-m.webp`}
        alt={`${petName}'s memorial garden in ${season}: a quiet meadow with an old oak tree and gifts left by friends.`}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
      />
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
        aria-hidden="true"
      />
      {tip ? (
        <div
          role="status"
          className="pointer-events-none absolute z-10 max-w-60 -translate-x-1/2 -translate-y-full rounded-2xl bg-cream/95 px-3 py-2 text-center shadow-[0_10px_30px_rgba(58,34,69,0.2)]"
          style={{ left: Math.max(90, Math.min(tip.x, (wrap.current?.clientWidth ?? 400) - 90)), top: Math.max(56, tip.y - 6) }}
        >
          <p className="title-4 text-ink">{tip.text}</p>
          {tip.sub ? <p className="mt-0.5 caption-2 text-ink-soft">{tip.sub}</p> : null}
        </div>
      ) : null}
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button type="button" className={btn} onClick={() => zoom(0.85)} aria-label="Move closer">
          <MagnifyingGlassPlus aria-hidden className="h-5 w-5" />
        </button>
        <button type="button" className={btn} onClick={() => zoom(1.18)} aria-label="Step back">
          <MagnifyingGlassMinus aria-hidden className="h-5 w-5" />
        </button>
        <button type="button" className={btn} onClick={reset} aria-label="Reset the view">
          <ArrowCounterClockwise aria-hidden className="h-5 w-5" />
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-4 left-4 hidden rounded-full bg-cream/80 px-3 py-1 caption-4 text-ink-soft backdrop-blur-sm sm:block">
        Drag to walk around the tree. Tap a gift to see who left it.
      </p>
    </div>
  );
}
