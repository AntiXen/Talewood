"use client";

/* The memorial garden in 2.5D. Painted sprites stand in a small 3D world under one big tree and are
   drawn with a fixed perspective camera on a single canvas: no 3D library, so it stays light on
   phones. It fills whatever box it is given (the memorial page makes that the whole screen).
   Placement is deterministic, so a garden always looks the same and only grows. Without JavaScript
   the painted backdrop still shows. */

import { useEffect, useRef, useState } from "react";
import { bloomStage, flowerVariants, giftByKind, centerpieceById, DEFAULT_LAYOUT, GARDEN_BOUNDS, type GardenLayout, type Season } from "@/content/gifts";
import manifest from "./manifest.json";

export type SceneGift = {
  id: string;
  kind: string;
  variant: string | null;
  giver_name: string;
  note: string | null;
  created_at: string;
  pos_x?: number | null;
  pos_z?: number | null;
  flip?: number | boolean;
};
/** A gift being placed: drawn see-through where the visitor wants it. */
export type Ghost = { sprite: string; h: number; x: number; z: number; flip: boolean };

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
const ok = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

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
  porchlight: { x: 0.72, y: 0.7, r: 0.55 },
  cake: { x: 0.5, y: 0.08, r: 0.35 },
  skylantern: { x: 0.5, y: 0.62, r: 0.9 },
  "cp-pebble": { x: 0.5, y: 0.36, r: 0.18 },
};

/** Drawn somewhere other than on the ground: the rainbow lives in the sky, butterflies roam the screen. */
const NOT_ON_GROUND = new Set(["rainbow", "butterflies"]);
/** Floats above the ground. Height in garden metres. */
const FLOAT: Record<string, number> = { skylantern: 3.6 };
/** Sizes that read better in the fixed view than the catalogue default. */
const SIZE_OVERRIDE: Record<string, number> = { porchlight: 1.9 };

/* ---------- placement ---------- */

type Placed = { id: string; sprite: string; x: number; z: number; y: number; h: number; w: number; flip: boolean; gift: SceneGift };

const TREE_Z = -2.0;
const TREE_H = 9.6;

export function spriteFor(g: Pick<SceneGift, "kind" | "variant" | "created_at">, now: number): { sprite: string; h: number } | null {
  const def = giftByKind(g.kind);
  if (!def) return null;
  if (g.kind === "flower") {
    const v = flowerVariants.find((f) => f.id === g.variant)?.id ?? "rose";
    const name = `flower-${v}-${bloomStage(g.created_at, now)}`;
    // flowers share one scale so they visibly grow from stage to stage
    return { sprite: name, h: (SIZES[name]?.h ?? 200) * 0.0026 };
  }
  return { sprite: def.sprite, h: SIZE_OVERRIDE[def.sprite] ?? def.size };
}

function place(gifts: SceneGift[], now: number): Placed[] {
  const out: Placed[] = [];
  // gifts with a chosen spot go first, so automatic ones fit around them
  const fixed = (g: SceneGift) => g.pos_x != null && g.pos_z != null;
  const sorted = [...gifts].sort((a, b) => Number(fixed(b)) - Number(fixed(a)) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const crowd = Math.max(0, sorted.length - 40) / 120; // the garden spreads out as it fills
  for (const g of sorted) {
    const s = spriteFor(g, now);
    if (!s || NOT_ON_GROUND.has(s.sprite)) continue;
    const size = SIZES[s.sprite] ?? { w: 1, h: 1 };
    const w = (s.h * size.w) / size.h;
    const big = s.h >= 0.85;
    const floating = s.sprite in FLOAT;
    let best: { x: number; z: number; score: number } | null = fixed(g) ? { x: g.pos_x!, z: g.pos_z!, score: 0 } : null;
    for (let t = 0; t < 24 && !fixed(g); t++) {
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
      let score = 0;
      if (Math.hypot(x, z - TREE_Z) < 1.4) score += 5;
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
    const flip = fixed(g) ? !!g.flip : rand(g.id, 7) < 0.5 && g.kind !== "porchlight";
    out.push({ id: g.id, sprite: s.sprite, x: best!.x, z: best!.z, y, h: s.h, w, flip, gift: g });
  }
  return out;
}

/* ---------- fixed camera ---------- */

type View = { pitch: number; dist: number; oy: number; squeeze: number; focal: number };

/** One fixed view per screen shape. Tall phone screens stand further back and pull the garden in. */
function viewFor(W: number, H: number): View {
  const a = W / H;
  if (a >= 1.25) return { pitch: 0.2, dist: 11.2, oy: 0.63, squeeze: 1, focal: Math.min(H * 1.12, W * 0.9) };
  const t = Math.max(0, Math.min(1, (a - 0.45) / 0.8)); // 0 = tall phone, 1 = nearly landscape
  return { pitch: 0.2, dist: 9.2 - t * 0.6, oy: 0.66 - t * 0.04, squeeze: 0.5 + t * 0.4, focal: Math.max(W * 1.05, H * (0.6 + t * 0.3)) };
}

const TARGET = { x: 0, y: 1.0, z: -0.4 };

function makeProjector(v: View, W: number, H: number) {
  const cy = TARGET.y + Math.sin(v.pitch) * v.dist;
  const cz = TARGET.z + Math.cos(v.pitch) * v.dist;
  // camera looks straight down the z axis, tilted by pitch
  const fy = -Math.sin(v.pitch), fz = -Math.cos(v.pitch);
  const uy = Math.cos(v.pitch), uz = -Math.sin(v.pitch);
  const ox = W / 2, oy = H * v.oy;
  return {
    horizon: oy - v.focal * Math.tan(v.pitch),
    /** The point on the ground under a screen position, or null above the horizon. */
    ground(sx: number, sy: number) {
      const A = (oy - sy) / v.focal;
      const vy = -cy;
      const den = uz - A * fz;
      if (Math.abs(den) < 1e-6) return null;
      const vz = (vy * (A * fy - uy)) / den;
      const depth = vy * fy + vz * fz;
      if (depth <= 0.5) return null;
      return { x: ((sx - ox) * depth) / v.focal, z: vz + cz };
    },
    project(x: number, y: number, z: number) {
      const vy = y - cy, vz = z - cz;
      const depth = vy * fy + vz * fz;
      const k = v.focal / depth;
      return { x: ox + x * k, y: oy - (vy * uy + vz * uz) * k, depth, k };
    },
  };
}

/* ---------- particles for each season ---------- */

type Mote = { x: number; y: number; s: number; v: number; ph: number };
const MOTE_STYLE: Record<Season, { color: string; count: number; fall: number }> = {
  winter: { color: "rgba(255,255,255,0.9)", count: 80, fall: 26 },
  spring: { color: "rgba(246,182,200,0.85)", count: 30, fall: 14 },
  autumn: { color: "rgba(214,120,48,0.85)", count: 22, fall: 18 },
  summer: { color: "rgba(255,240,190,0.7)", count: 26, fall: -4 },
};

/* ---------- component ---------- */

export function GardenWorld({
  gifts,
  season,
  petName,
  centerpiece,
  resting = false,
  highlightId = null,
  layout = DEFAULT_LAYOUT,
  ghost = null,
  onPick,
}: {
  gifts: SceneGift[];
  season: Season;
  petName: string;
  centerpiece: string;
  resting?: boolean;
  highlightId?: string | null;
  layout?: GardenLayout;
  ghost?: Ghost | null;
  /** When set, a tap on the ground reports that spot instead of showing who left a gift. */
  onPick?: (x: number, z: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dirty = useRef(true);
  const hits = useRef<{ x: number; y: number; w: number; h: number; p: Placed }[]>([]);
  const [tip, setTip] = useState<{ x: number; y: number; text: string; sub: string } | null>(null);
  const [ready, setReady] = useState(false);
  const placedRef = useRef<Placed[]>([]);
  const skyRef = useRef({ rainbow: false, butterflies: 0 });
  const highlight = useRef<string | null>(null);
  const layoutRef = useRef(layout);
  const ghostRef = useRef(ghost);
  const pickRef = useRef(onPick);
  useEffect(() => {
    layoutRef.current = layout;
    ghostRef.current = ghost;
    pickRef.current = onPick;
    dirty.current = true;
  }, [layout, ghost, onPick]);

  useEffect(() => {
    placedRef.current = place(gifts, Date.now());
    skyRef.current = {
      rainbow: gifts.some((g) => g.kind === "rainbow"),
      butterflies: Math.min(12, gifts.filter((g) => g.kind === "butterflies").length * 3),
    };
    dirty.current = true;
  }, [gifts]);

  useEffect(() => {
    highlight.current = highlightId;
    dirty.current = true;
  }, [highlightId]);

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
    let view = viewFor(1, 1);
    let lastP: ReturnType<typeof makeProjector> | null = null;
    let motes: Mote[] = [];
    const style = MOTE_STYLE[season];
    const onReady = () => {
      dirty.current = true;
      kick();
    };
    const mobile = () => W < 700;

    function resize() {
      const r = box.getBoundingClientRect();
      W = Math.round(r.width);
      H = Math.round(r.height);
      dpr = Math.min(window.devicePixelRatio || 1, mobile() ? 1.75 : 2);
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
      view = viewFor(W, H);
      const n = Math.round(style.count * Math.min(1.4, (W * H) / (1280 * 720)) + 8);
      motes = Array.from({ length: n }, (_, i) => ({
        x: rand(`m${i}`, 1) * W,
        y: rand(`m${i}`, 2) * H,
        s: 1 + rand(`m${i}`, 3) * 2.2,
        v: 0.6 + rand(`m${i}`, 4),
        ph: rand(`m${i}`, 5) * 6.28,
      }));
      dirty.current = true;
    }

    function draw(t: number) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const P = makeProjector(view, W, H);
      lastP = P;

      // painted backdrop, its fence line locked to the camera horizon
      const bg = load(`scene-${season}${mobile() ? "-m" : ""}`, onReady);
      if (ok(bg)) {
        const iw = bg.naturalWidth, ih = bg.naturalHeight;
        const hy = 0.4 * ih;
        const s = Math.max(W / iw, P.horizon / hy, (H - P.horizon) / (ih - hy));
        ctx.drawImage(bg, (W - iw * s) / 2, P.horizon - hy * s, iw * s, ih * s);
      } else {
        ctx.fillStyle = "#cfe0c4";
        ctx.fillRect(0, 0, W, H);
      }

      // a rainbow in the sky, behind the tree
      if (skyRef.current.rainbow) {
        const rb = load("rainbow", onReady);
        if (ok(rb)) {
          const rw = Math.min(W * (mobile() ? 0.8 : 0.44), 800);
          const rh = (rw * rb.naturalHeight) / rb.naturalWidth;
          const rx = W * (mobile() ? 0.62 : 0.68) - rw / 2;
          const ry = P.horizon - rh * 0.95;
          ctx.globalAlpha = 0.6 + (reduce ? 0 : Math.sin(t / 4000) * 0.05);
          ctx.drawImage(rb, rx, ry, rw, rh);
          ctx.globalAlpha = 1;
        }
      }

      type D = { depth: number; fn: () => void };
      const list: D[] = [];
      const hitList: typeof hits.current = [];
      const shadows: (() => void)[] = [];

      const stand = (name: string, x: number, y: number, z: number, hm: number, flip: boolean, p: Placed | null, after?: (sx: number, sy: number, sw: number, sh: number) => void, alpha = 1) => {
        const img = load(name, onReady);
        if (!ok(img)) return;
        const base = P.project(x, y, z);
        if (base.depth < 0.5) return;
        const sh = hm * base.k;
        const sw = (sh * img.naturalWidth) / img.naturalHeight;
        const bob = name in FLOAT && !reduce ? Math.sin(t / 900 + x * 3) * sh * 0.06 : 0;
        const sx = base.x - sw / 2;
        const sy = base.y - sh + bob;
        if (sx > W + 50 || sx + sw < -50) return;
        const ground = P.project(x, 0, z);
        const shw = sw * (name in FLOAT ? 0.5 : 0.95);
        shadows.push(() => {
          ctx.globalAlpha = name in FLOAT ? 0.3 : 1;
          ctx.drawImage(shadow, ground.x - shw / 2, ground.y - shw * 0.14, shw, shw * 0.28);
          ctx.globalAlpha = 1;
        });
        list.push({
          depth: base.depth,
          fn: () => {
            if ((p && p.id === highlight.current && !reduce) || alpha < 1) {
              ctx.globalAlpha = 0.6 + Math.sin(t / 380) * 0.4;
              ctx.drawImage(ring, ground.x - sw * 0.9, ground.y - sw * 0.26, sw * 1.8, sw * 0.52);
              ctx.globalAlpha = 1;
            }
            ctx.globalAlpha = alpha;
            if (flip) {
              ctx.save();
              ctx.translate(sx + sw, sy);
              ctx.scale(-1, 1);
              ctx.drawImage(img, 0, 0, sw, sh);
              ctx.restore();
            } else ctx.drawImage(img, sx, sy, sw, sh);
            ctx.globalAlpha = 1;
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

      stand(`tree-${season}`, 0, 0, TREE_Z, TREE_H, false, null);
      const L = layoutRef.current.cp;
      stand(`cp-${cp.id}`, L.x * view.squeeze, 0, L.z, 1.85, L.flip, null, (sx, sy, sw, sh) => {
        if (!cp.plaque) return;
        const q = cp.plaque;
        ctx.save();
        // the name is never mirrored: only the plaque position and slant follow the flip
        ctx.translate(sx + sw * (L.flip ? 1 - q.x : q.x), sy + sh * q.y);
        ctx.rotate(L.flip ? -q.rot : q.rot);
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
      for (const p of placedRef.current) stand(p.sprite, p.x * view.squeeze, p.y, p.z, p.h, p.flip, p);
      const gh = ghostRef.current;
      if (gh) stand(gh.sprite, gh.x * view.squeeze, gh.sprite in FLOAT ? FLOAT[gh.sprite] : 0, gh.z, gh.h, gh.flip, null, undefined, reduce ? 0.8 : 0.62 + Math.sin(t / 300) * 0.18);

      for (const s of shadows) s();
      list.sort((a, b) => b.depth - a.depth);
      for (const d of list) d.fn();
      hits.current = hitList.reverse();

      // butterflies wander the whole screen, each on its own slow looping path
      const nb = skyRef.current.butterflies;
      for (let i = 0; i < nb; i++) {
        const img = load(`butterfly-${(i % 3) + 1}`, onReady);
        if (!ok(img)) continue;
        const sd = `b${i}`;
        const sp = reduce ? 0 : 0.00009 + rand(sd, 1) * 0.00006;
        const a1 = rand(sd, 2) * 6.28, a2 = rand(sd, 3) * 6.28;
        const tt = t * sp;
        const px = (u: number) => W * (0.5 + 0.44 * Math.sin(u + a1) * Math.cos(u * 0.37 + a2));
        const py = (u: number) => H * (0.42 + 0.3 * Math.sin(u * 1.31 + a2) + 0.04 * Math.sin(u * 7 + a1));
        const x = px(tt), y = py(tt);
        const heading = px(tt + 0.01) - x;
        const size = (mobile() ? 30 : 42) * (0.8 + rand(sd, 4) * 0.45);
        const flap = reduce ? 1 : 0.3 + Math.abs(Math.sin(t / (70 + rand(sd, 5) * 40) + a1)) * 0.7;
        const bw = size, bh = (size * img.naturalHeight) / img.naturalWidth;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t / 600 + a2) * 0.15);
        ctx.scale((heading < 0 ? -1 : 1) * flap, 1);
        ctx.drawImage(img, -bw / 2, -bh / 2, bw, bh);
        ctx.restore();
      }

      // weather: snow, petals, leaves or summer light motes
      if (!reduce) {
        ctx.fillStyle = style.color;
        const dt = Math.min(64, t - lastDraw) / 1000;
        for (const m of motes) {
          m.y += style.fall * m.v * dt;
          m.x += Math.sin(t / 1300 + m.ph) * 0.3;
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
      if (!reduce || dirty.current) {
        draw(t);
        dirty.current = false;
        setReady(true);
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    function click(e: MouseEvent) {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (pickRef.current) {
        const g = lastP?.ground(x, y);
        if (!g) return;
        const gx = Math.max(-GARDEN_BOUNDS.x, Math.min(GARDEN_BOUNDS.x, g.x / view.squeeze));
        const gz = Math.max(GARDEN_BOUNDS.zMin, Math.min(GARDEN_BOUNDS.zMax, g.z));
        pickRef.current(gx, gz);
        return;
      }
      const hit = hits.current.find((h) => x >= h.x + h.w * 0.15 && x <= h.x + h.w * 0.85 && y >= h.y + h.h * 0.1 && y <= h.y + h.h);
      const g = hit?.p.gift;
      if (!g) return setTip(null);
      const def = giftByKind(g.kind);
      const what = g.kind === "flower" ? `A ${(flowerVariants.find((f) => f.id === g.variant)?.label ?? "flower").toLowerCase()}` : (def?.label ?? "A gift");
      setTip({ x: hit.x + hit.w / 2, y: hit.y, text: `${what} from ${g.giver_name}`, sub: g.note ?? "" });
    }
    el.addEventListener("click", click);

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
    const poke = window.setInterval(() => dirty.current && kick(), 250);
    resize();
    kick();

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(poke);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      el.removeEventListener("click", click);
    };
  }, [season, centerpiece, petName, resting]);

  return (
    <div ref={wrap} className="absolute inset-0 select-none overflow-hidden bg-[#cfe0c4]">
      {/* painted backdrop for first paint and for visitors without JavaScript */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${BASE}scene-${season}-m.webp`}
        alt={`${petName}'s memorial garden in ${season}: a quiet meadow with an old oak tree and gifts left by friends.`}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
      />
      <canvas ref={canvas} className={`absolute inset-0 h-full w-full ${onPick ? "cursor-crosshair" : ""}`} aria-hidden="true" />
      {tip ? (
        <div
          role="status"
          className="pointer-events-none absolute z-10 max-w-60 -translate-x-1/2 -translate-y-full rounded-2xl border border-white/50 bg-cream/80 px-3 py-2 text-center shadow-[0_10px_30px_rgba(58,34,69,0.2)] backdrop-blur-md"
          style={{ left: Math.max(90, Math.min(tip.x, (wrap.current?.clientWidth ?? 400) - 90)), top: Math.max(56, tip.y - 6) }}
        >
          <p className="title-4 text-ink">{tip.text}</p>
          {tip.sub ? <p className="mt-0.5 caption-2 text-ink-soft">{tip.sub}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
