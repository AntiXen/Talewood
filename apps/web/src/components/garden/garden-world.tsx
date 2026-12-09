"use client";

/* The memorial garden in 2.5D. Painted sprites stand in a small 3D world under one big tree and are
   drawn with a fixed perspective camera on a single canvas: no 3D library, so it stays light on
   phones. It fills whatever box it is given (the memorial page makes that the whole screen).

   What makes it feel alive:
   - the light follows the visitor's own clock (day, dusk, night), and at night every candle,
     tea light and porchlight glows and fireflies come out
   - every sprite is tinted to the season's light so the pieces sit in one painting
   - a sky lantern drifts on the wind
   - a new gift grows into place

   Placement is deterministic, so a garden always looks the same and only grows. Without JavaScript
   the painted backdrop still shows. */

import { useEffect, useRef, useState } from "react";
import {
  bloomStage,
  centerpieceById,
  DEFAULT_LAYOUT,
  flowerVariants,
  GARDEN_BOUNDS,
  giftByKind,
  type GardenLayout,
  type Season,
} from "@/content/gifts";
import manifest from "./manifest.json";
import { preload } from "react-dom";
import { gardenSrc } from "./asset";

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
export type TimeOfDay = "day" | "dusk" | "night";
export type Occasion = "birthday" | "anniversary";

const SIZES = manifest as Record<string, { w: number; h: number }>;

/** The light outside, from the visitor's own clock. */
export function timeNow(d = new Date()): TimeOfDay {
  const h = d.getHours();
  if (h >= 7 && h < 17) return "day";
  if ((h >= 17 && h < 19) || (h >= 5 && h < 7)) return "dusk";
  return "night";
}

/* ---------- helpers ---------- */

/** Small deterministic hash of a string to [0, 1). */
function rand(seed: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const raw = new Map<string, HTMLImageElement>();
function load(src: string, onReady: () => void): HTMLImageElement {
  let img = raw.get(src);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = src;
    raw.set(src, img);
  }
  if (!img.complete) img.addEventListener("load", onReady, { once: true });
  return img;
}
const ok = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/** Each season's light, laid over every sprite so the cut out pieces match the painted backdrop. */
const TINT: Record<Season, string> = {
  winter: "rgba(196,210,255,0.16)",
  spring: "rgba(255,226,236,0.07)",
  summer: "rgba(255,226,160,0.08)",
  autumn: "rgba(255,168,92,0.12)",
};
const SEASON_GRASS: Record<Season, { rgb: [number, number, number]; amount: number; rest: number } | null> = {
  winter: { rgb: [236, 240, 250], amount: 0.78, rest: 0.18 },
  autumn: { rgb: [196, 160, 84], amount: 0.55, rest: 0 },
  spring: null,
  summer: null,
};
const CLOUD_TINT: Record<Season, { rgb: [number, number, number]; amount: number } | null> = {
  summer: { rgb: [255, 250, 242], amount: 0.5 },
  spring: { rgb: [255, 246, 248], amount: 0.48 },
  winter: { rgb: [238, 236, 252], amount: 0.55 },
  autumn: null,
};
type Sprite = HTMLCanvasElement & { naturalWidth: number; naturalHeight: number };
const tinted = new Map<string, Sprite>();
/** Sprites asked for but not loaded yet in the current frame; the garden is revealed at zero. */
let missing = 0;
/** The sprite, tinted once for the season and kept. Null until the file has loaded. */
function sprite(name: string, season: Season, onReady: () => void): Sprite | null {
  const key = `${season}:${name}`;
  const hit = tinted.get(key);
  if (hit) return hit;
  const img = load(gardenSrc(name), onReady);
  if (!ok(img)) {
    missing++;
    return null;
  }
  const c = document.createElement("canvas") as Sprite;
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.naturalWidth = c.width;
  c.naturalHeight = c.height;
  const g = c.getContext("2d", { willReadFrequently: /^(cp|cloud)-/.test(name) })!;
  g.drawImage(img, 0, 0);
  // the resting places are painted with summer grass; in winter it takes a dusting of snow and in
  // autumn it turns golden, so the bed matches the lawn around it
  const turn = name.startsWith("cp-") ? SEASON_GRASS[season] : null;
  if (turn) {
    const d = g.getImageData(0, 0, c.width, c.height);
    const px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], gg = px[i + 1], bb = px[i + 2];
      if (px[i + 3] === 0) continue;
      // grass and moss: clearly greener than blue and not much redder than green
      const grass = gg > bb + 18 && gg >= r * 0.8;
      const k = grass ? Math.min(1, (gg - bb) / 50) * turn.amount : turn.rest;
      px[i] = r + (turn.rgb[0] - r) * k;
      px[i + 1] = gg + (turn.rgb[1] - gg) * k;
      px[i + 2] = bb + (turn.rgb[2] - bb) * k;
    }
    g.putImageData(d, 0, 0);
  }
  // the clouds are painted at sunset; by day they whiten, in winter they go pale lilac
  const sky = name.startsWith("cloud-") ? CLOUD_TINT[season] : null;
  if (sky) {
    const d = g.getImageData(0, 0, c.width, c.height);
    const px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue;
      px[i] += (sky.rgb[0] - px[i]) * sky.amount;
      px[i + 1] += (sky.rgb[1] - px[i + 1]) * sky.amount;
      px[i + 2] += (sky.rgb[2] - px[i + 2]) * sky.amount;
    }
    g.putImageData(d, 0, 0);
  }
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = TINT[season];
  g.fillRect(0, 0, c.width, c.height);
  tinted.set(key, c);
  return c;
}
const has = (name: string) => name in SIZES;

/** Soft round sprite used for contact shadows and for glows. */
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

/** Upright things get a small, tight contact shadow where they touch the grass. Beds, plants on their
    own soil and flat things get none, because they sit in the ground rather than on it. */
const UPRIGHT = new Set(["bench", "birdbath", "chime", "statue", "porchlight", "candle", "tealight", "cake", "frame", "pinwheel", "bowl", "bouquet"]);
/** Drawn somewhere other than on the ground: the rainbow lives in the sky, butterflies roam the screen. */
const NOT_ON_GROUND = new Set(["rainbow", "butterflies"]);
/** Floats above the ground. Height in garden metres. */
const FLOAT: Record<string, number> = { skylantern: 3.6 };
/** Sizes that read better in the fixed view than the catalogue default. */
const SIZE_OVERRIDE: Record<string, number> = { porchlight: 1.9 };
/** The resting place art is painted from a little higher than the scene; a slight squash seats it in the lawn. */
const CP_SQUASH = 0.86;

/* ---------- wind ---------- */

/** One wind for the whole garden: a light breeze with a gust every several seconds. 0 is still air,
    about 1.2 is the top of a gust. Everything that moves reads it, so a gust arrives everywhere together. */
export function windAt(sec: number) {
  const breeze = 0.28 + 0.12 * Math.sin(sec * 0.13) + 0.05 * Math.sin(sec * 0.71);
  const g = Math.max(0, Math.sin(sec * 0.52 + Math.sin(sec * 0.19) * 2.2));
  return breeze + Math.pow(g, 5) * 0.95;
}
/** How far the wind bends each thing at its top, as a share of its height. */
const TREE_BEND: Record<Season, number> = { spring: 0.028, summer: 0.028, autumn: 0.024, winter: 0.012 };
const BEND: Record<string, number> = { pinwheel: 0.035, chime: 0.03, bouquet: 0.02, wreath: 0.008 };
const FLOWER_BEND = 0.055;
/** Gusts come in from the left and take a moment to cross the garden. */
const gustDelay = (x: number) => (x + 10) / 7;

/* ---------- placement ---------- */

type Placed = { id: string; sprite: string; x: number; z: number; y: number; h: number; w: number; flip: boolean; gift: SceneGift };

const TREE_Z = -2.0;
const TREE_H = 9.6;

export function spriteFor(g: Pick<SceneGift, "kind" | "variant" | "created_at">, now: number) {
  const def = giftByKind(g.kind);
  if (!def) return null;
  if (g.kind === "flower") {
    const f = flowerVariants.find((x) => x.id === g.variant) ?? flowerVariants[0];
    const name = `flower-${f.id}-${bloomStage(g.created_at, now)}`;
    // each stage keeps its painted size relative to the grown plant, so the plant visibly grows
    const grown = SIZES[`flower-${f.id}-3`]?.h ?? 200;
    return { sprite: name, h: f.height * ((SIZES[name]?.h ?? grown) / grown) };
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
    // room is kept for the grown plant, so a flower never moves as it grows
    const grown = g.kind === "flower" ? spriteFor({ ...g, created_at: "1970-01-01T00:00:00Z" }, now)! : s;
    const size = SIZES[grown.sprite] ?? { w: 1, h: 1 };
    const w = (grown.h * size.w) / size.h;
    const big = grown.h >= 0.85 && g.kind !== "flower";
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

/** One fixed view per screen shape. Tall phone screens stand further back and pull the garden in.
    The lens is then narrowed until the whole tree, crown included, fits under `topPad` of the screen. */
function viewFor(W: number, H: number, topPad: number): View {
  const a = W / H;
  let v: View;
  if (a >= 1.25) v = { pitch: 0.2, dist: 11.2, oy: 0.75, squeeze: 1, focal: Math.min(H * 1.12, W * 0.9) };
  else {
    const t = Math.max(0, Math.min(1, (a - 0.45) / 0.8)); // 0 = tall phone, 1 = nearly landscape
    v = { pitch: 0.2, dist: 9.2 - t * 0.6, oy: 0.66 + t * 0.06, squeeze: 0.5 + t * 0.4, focal: Math.max(W * 1.05, H * (0.6 + t * 0.3)) };
  }
  // how high the crown reaches per unit of focal length
  const top = makeProjector({ ...v, focal: 1 }, 0, 0).project(0, TREE_H * 0.99, TREE_Z);
  const reach = -top.y; // screen units above oy, per unit focal
  const room = v.oy * H - topPad;
  if (reach > 0 && room > 0) v.focal = Math.min(v.focal, room / reach);
  return v;
}

const TARGET = { x: 0, y: 1.0, z: -0.4 };

function makeProjector(v: View, W: number, H: number) {
  const cy = TARGET.y + Math.sin(v.pitch) * v.dist;
  const cz = TARGET.z + Math.cos(v.pitch) * v.dist;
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

/* ---------- light and weather ---------- */

/** Laid over the finished scene with multiply. Lights are drawn after it, so they glow. */
const SHADE: Record<TimeOfDay, string | null> = {
  day: null,
  dusk: "rgba(255,170,140,0.9)",
  night: "rgba(58,66,128,0.95)",
};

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
  light = null,
  topPad = 0.05,
  daysAhead = 0,
  occasion = null,
  visitors = 0,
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
  /** Forces the light; null follows the visitor's clock. */
  light?: TimeOfDay | null;
  /** Shows the garden as it will look this many days from now (flowers grow). For previews. */
  daysAhead?: number;
  /** Space kept clear above the crown, as a share of the height (for a title laid over the sky). */
  topPad?: number;
  /** A birthday brings string lights and a cake; the anniversary of their passing, a ring of candles. */
  occasion?: Occasion | null;
  /** Other people looking at this garden right now, each shown as a small drifting light. */
  visitors?: number;
  /** When set, tapping or dragging on the ground reports that spot instead of showing who left a gift. */
  onPick?: (x: number, z: number) => void;
}) {
  // start fetching the big pieces with the page, before any script runs
  preload(gardenSrc(`scene-${season}`), { as: "image", media: "(min-width: 700px)", fetchPriority: "high" });
  preload(gardenSrc(`scene-${season}-m`), { as: "image", media: "(max-width: 699.98px)", fetchPriority: "high" });
  preload(gardenSrc(`tree-${season}`), { as: "image" });
  preload(gardenSrc(`sky-${season}`), { as: "image" });
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dirty = useRef(true);
  const hits = useRef<{ x: number; y: number; w: number; h: number; p: Placed }[]>([]);
  const [tip, setTip] = useState<{ id: string; x: number; y: number; name: string; what: string; note: string; at: string } | null>(null);
  const [ready, setReady] = useState(false);
  const placedRef = useRef<Placed[]>([]);
  const skyRef = useRef({ rainbow: false, butterflies: 0 });
  const highlight = useRef<{ id: string | null; at: number }>({ id: null, at: 0 });
  const layoutRef = useRef(layout);
  const ghostRef = useRef(ghost);
  const pickRef = useRef(onPick);
  const lightRef = useRef<TimeOfDay>(light ?? "day");
  const extraRef = useRef({ occasion, visitors });
  useEffect(() => {
    extraRef.current = { occasion, visitors: Math.min(8, Math.max(0, visitors)) };
    dirty.current = true;
  }, [occasion, visitors]);

  useEffect(() => {
    layoutRef.current = layout;
    ghostRef.current = ghost;
    pickRef.current = onPick;
    lightRef.current = light ?? timeNow();
    dirty.current = true;
  }, [layout, ghost, onPick, light]);

  useEffect(() => {
    placedRef.current = place(gifts, Date.now() + daysAhead * 86400000);
    skyRef.current = {
      rainbow: gifts.some((g) => g.kind === "rainbow"),
      butterflies: Math.min(12, gifts.filter((g) => g.kind === "butterflies").length * 3),
    };
    dirty.current = true;
  }, [gifts, daysAhead]);

  useEffect(() => {
    highlight.current = { id: highlightId, at: performance.now() };
    dirty.current = true;
  }, [highlightId]);

  useEffect(() => {
    const el = canvas.current!;
    const box = wrap.current!;
    const ctx = el.getContext("2d", { alpha: false })!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const contact = radial([[0, "rgba(46,36,26,0.5)"], [0.5, "rgba(46,36,26,0.2)"], [1, "rgba(46,36,26,0)"]]);
    const glow = radial([[0, "rgba(255,214,140,0.95)"], [0.25, "rgba(255,190,110,0.45)"], [1, "rgba(255,170,90,0)"]]);
    const pool = radial([[0, "rgba(255,190,120,0.55)"], [0.5, "rgba(255,170,100,0.18)"], [1, "rgba(255,160,90,0)"]]);
    const ring = radial([[0, "rgba(255,240,200,0)"], [0.62, "rgba(255,240,200,0)"], [0.78, "rgba(255,236,190,0.75)"], [1, "rgba(255,236,190,0)"]]);
    const firefly = radial([[0, "rgba(255,250,190,1)"], [0.3, "rgba(230,255,140,0.5)"], [1, "rgba(200,255,120,0)"]], 32);
    const cp = centerpieceById(centerpiece);
    let W = 0, H = 0, dpr = 1, raf = 0, visible = true, lastDraw = 0;
    let view = viewFor(1, 1, 0);
    let lastP: ReturnType<typeof makeProjector> | null = null;
    let motes: Mote[] = [];
    type Cloud = { sprite: string; w: number; y: number; speed: number; start: number };
    let clouds: Cloud[] = [];
    // the painted backdrop with its sky cut out: drawn over the clouds so they pass behind trees and hills
    let fg: { key: string; canvas: HTMLCanvasElement } | null = null;
    let revealAt = 0;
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
      view = viewFor(W, H, H * topPad);
      const n = Math.round(style.count * Math.min(1.4, (W * H) / (1280 * 720)) + 8);
      // a few clouds crossing the sky, each at its own height and pace
      clouds = Array.from({ length: W > 900 ? 5 : 3 }, (_, i) => ({
        sprite: `cloud-${(i % 6) + 1}`,
        w: W * (mobile() ? 0.42 + rand(`c${i}`, 1) * 0.2 : 0.17 + rand(`c${i}`, 1) * 0.13),
        y: 0.12 + rand(`c${i}`, 2) * 0.42,
        speed: 2.2 + rand(`c${i}`, 3) * 3.6,
        start: rand(`c${i}`, 4),
      }));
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
      const tod = lightRef.current;
      const dark = tod !== "day";

      // painted backdrop, its fence line locked to the camera horizon
      missing = 0;
      const bgName = `scene-${season}${mobile() ? "-m" : ""}`;
      const bg = load(gardenSrc(bgName), onReady);
      if (!ok(bg)) missing++;
      let bgRect: [number, number, number, number] | null = null;
      if (ok(bg)) {
        const iw = bg.naturalWidth, ih = bg.naturalHeight;
        const hy = 0.4 * ih;
        const s = Math.max(W / iw, P.horizon / hy, (H - P.horizon) / (ih - hy));
        bgRect = [(W - iw * s) / 2, P.horizon - hy * s, iw * s, ih * s];
        ctx.drawImage(bg, ...bgRect);
      } else {
        ctx.fillStyle = "#cfe0c4";
        ctx.fillRect(0, 0, W, H);
      }

      // a rainbow in the sky, behind the tree (only by daylight)
      if (skyRef.current.rainbow && tod === "day") {
        const rb = sprite("rainbow", season, onReady);
        if (rb) {
          const rw = Math.min(W * (mobile() ? 0.8 : 0.44), 800);
          const rh = (rw * rb.naturalHeight) / rb.naturalWidth;
          ctx.globalAlpha = 0.6 + (reduce ? 0 : Math.sin(t / 4000) * 0.05);
          ctx.drawImage(rb, W * (mobile() ? 0.62 : 0.68) - rw / 2, P.horizon - rh * 0.95, rw, rh);
          ctx.globalAlpha = 1;
        }
      }

      // clouds drift slowly left to right and come round again, drawn every frame for a smooth glide;
      // the backdrop minus its sky goes back on top, so they pass behind the painted trees and hills
      const mask = load(gardenSrc(`sky-${season}`), onReady);
      if (!ok(mask)) missing++;
      if (bgRect && ok(mask)) {
        if (!fg || fg.key !== bgName) {
          const c = document.createElement("canvas");
          c.width = bg.naturalWidth;
          c.height = Math.ceil(bg.naturalHeight * 0.45); // the sky never reaches below the fence line
          const g = c.getContext("2d")!;
          g.drawImage(bg, 0, 0);
          g.globalCompositeOperation = "destination-out";
          g.drawImage(mask, 0, 0, bg.naturalWidth, bg.naturalHeight);
          fg = { key: bgName, canvas: c };
        }
        const sec = t / 1000;
        ctx.globalAlpha = 0.92;
        for (const c of clouds) {
          const img = sprite(c.sprite, season, onReady);
          if (!img) continue;
          const ch = (c.w * img.naturalHeight) / img.naturalWidth;
          const span = W + c.w * 2;
          const x = ((((c.start * span + (reduce ? 0 : sec * c.speed + windAt(sec) * 5)) % span) + span) % span) - c.w;
          const y = Math.max(4, P.horizon * c.y - ch / 2);
          ctx.drawImage(img, x, y, c.w, ch);
        }
        ctx.globalAlpha = 1;
        const [bx, by, bw, bh] = bgRect;
        ctx.drawImage(fg.canvas, bx, by, bw, (bh * fg.canvas.height) / bg.naturalHeight);
      }

      type D = { depth: number; fn: () => void };
      const list: D[] = [];
      const hitList: typeof hits.current = [];
      const contacts: (() => void)[] = [];
      const lights: (() => void)[] = [];

      const stand = (
        name: string,
        x: number,
        y: number,
        z: number,
        hm: number,
        flip: boolean,
        p: Placed | null,
        opts: { after?: (sx: number, sy: number, sw: number, sh: number) => void; alpha?: number; squash?: number; grow?: number } = {},
      ) => {
        const img = sprite(name, season, onReady);
        if (!img) return;
        const base = P.project(x, y, z);
        if (base.depth < 0.5) return;
        const grow = opts.grow ?? 1;
        const sh = hm * base.k * (opts.squash ?? 1) * grow;
        const sw = ((hm * base.k * img.naturalWidth) / img.naturalHeight) * grow;
        // floating things ride the wind: a slow wandering drift, rising and sinking, with a gentle sway
        let sx = base.x - sw / 2;
        let sy = base.y - sh;
        let sway = 0;
        if (name in FLOAT && !reduce) {
          const ph = x * 7.3 + z * 3.1;
          const u = t / 1000;
          const dx = Math.sin(u * 0.11 + ph) * 1.6 + Math.sin(u * 0.27 + ph * 2) * 0.6 + windAt(u - gustDelay(x)) * 0.6;
          const dy = Math.sin(u * 0.17 + ph * 1.3) * 0.7 + Math.sin(u * 0.41 + ph) * 0.2;
          sx += dx * base.k;
          sy -= dy * base.k;
          sway = Math.sin(u * 0.9 + ph) * 0.07 + Math.sin(u * 0.37 + ph * 2) * 0.04;
        }
        if (sx > W + 50 || sx + sw < -50) return;
        const ground = P.project(x, 0, z);
        if (UPRIGHT.has(name)) {
          contacts.push(() => {
            ctx.globalAlpha = 0.8;
            ctx.drawImage(contact, ground.x - sw * 0.32, ground.y - sw * 0.035, sw * 0.64, sw * 0.08);
            ctx.globalAlpha = 1;
          });
        }
        const fl = FLAMES[name];
        if (fl) {
          lights.push(() => {
            const flick = reduce ? 0.85 : 0.75 + Math.sin(t / 110 + x * 9) * 0.1 + Math.sin(t / 47 + z * 5) * 0.08;
            const fx = flip ? sx + sw * (1 - fl.x) : sx + sw * fl.x;
            const fy = sy + sh * fl.y;
            const strength = dark ? 1 : 0.8;
            const r = sw * fl.r * (0.9 + flick * 0.2) * (dark ? 1.6 : 1);
            ctx.globalCompositeOperation = "lighter";
            if (dark && !(name in FLOAT)) {
              // a warm pool of light on the grass around it
              const pr = Math.max(sw * 2.2, 40) * (tod === "night" ? 1.2 : 0.8);
              ctx.globalAlpha = (tod === "night" ? 0.75 : 0.4) * flick;
              ctx.drawImage(pool, ground.x - pr, ground.y - pr * 0.32, pr * 2, pr * 0.64);
            }
            ctx.globalAlpha = flick * strength;
            ctx.drawImage(glow, fx - r, fy - r, r * 2, r * 2);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
          });
        }
        // plants and light things bend in the wind from a still base: the trunk, the soil, the post
        const amp = reduce ? 0 : name.startsWith("tree-") ? TREE_BEND[season] : name.startsWith("flower-") ? FLOWER_BEND : (BEND[name] ?? 0);
        let lean = 0;
        if (amp) {
          const sec = t / 1000;
          const w = windAt(sec - gustDelay(x));
          const flutter = Math.sin(sec * (2.1 + ((x * 13.7) % 1)) + x * 5) * 0.25;
          lean = (w + flutter * w) * amp * sh;
        }
        const soil = name.startsWith("flower-") ? 0.14 : name.startsWith("tree-") ? 0.1 : 0.05;
        const strips = name.startsWith("tree-") ? (mobile() ? 12 : 28) : mobile() ? 4 : 6;
        /** Draws the sprite in horizontal strips, each shifted more the higher it sits. */
        const drawBent = (ox: number, oy: number, sign: number) => {
          const iw = img.naturalWidth, ih = img.naturalHeight;
          for (let i = 0; i < strips; i++) {
            const y0 = i / strips, y1 = (i + 1) / strips;
            const k = Math.max(0, (1 - (y0 + y1) / 2 - soil) / (1 - soil));
            ctx.drawImage(img, 0, y0 * ih, iw, (y1 - y0) * ih + 1, ox + sign * lean * k * k, oy + y0 * sh, sw, (y1 - y0) * sh + 1);
          }
        };
        // tiny things are not worth the extra draws: their sway would be under a pixel or two
        const bends = Math.abs(lean) > 0.6 && sh > 24;
        list.push({
          depth: base.depth,
          fn: () => {
            const alpha = opts.alpha ?? 1;
            if ((p && p.id === highlight.current.id && !reduce) || alpha < 1) {
              ctx.globalAlpha = 0.6 + Math.sin(t / 380) * 0.4;
              ctx.drawImage(ring, ground.x - sw * 0.9, ground.y - sw * 0.26, sw * 1.8, sw * 0.52);
            }
            ctx.globalAlpha = alpha;
            if (sway) {
              // hangs from its top, so it swings around a point above its centre
              ctx.save();
              ctx.translate(sx + sw / 2, sy);
              ctx.rotate(sway);
              ctx.translate(-(sx + sw / 2), -sy);
            }
            if (flip) {
              ctx.save();
              ctx.translate(sx + sw, sy);
              ctx.scale(-1, 1);
              if (bends) drawBent(0, 0, -1);
              else ctx.drawImage(img, 0, 0, sw, sh);
              ctx.restore();
            } else if (bends) drawBent(sx, sy, 1);
            else ctx.drawImage(img, sx, sy, sw, sh);
            if (sway) ctx.restore();
            ctx.globalAlpha = 1;
            opts.after?.(sx, sy, sw, sh);
          },
        });
        if (p) hitList.push({ x: sx, y: sy, w: sw, h: sh, p });
      };

      stand(`tree-${season}`, 0, 0, TREE_Z, TREE_H, false, null);

      // the resting place: facing left (as painted), right (mirrored) or front (its own art when present)
      const L = layoutRef.current.cp;
      const front = L.face === "front" && has(`cp-${cp.id}-front`);
      const cpName = front ? `cp-${cp.id}-front` : `cp-${cp.id}`;
      const cpFlip = L.face === "right";
      stand(cpName, L.x * view.squeeze, 0, L.z, 2.4, cpFlip, null, {
        squash: CP_SQUASH,
        after: (sx, sy, sw, sh) => {
          const q = front ? ("plaqueFront" in cp ? (cp as { plaqueFront?: typeof cp.plaque }).plaqueFront : null) : cp.plaque;
          if (!q) return;
          ctx.save();
          // the name is never mirrored: only the plaque position and slant follow the turn
          ctx.translate(sx + sw * (cpFlip ? 1 - q.x : q.x), sy + sh * q.y);
          ctx.rotate(cpFlip ? -q.rot : q.rot);
          ctx.scale(1, CP_SQUASH);
          let size = Math.max(9, sw * q.w * 0.3);
          ctx.font = `600 ${size}px Fraunces, Georgia, serif`;
          const tw = ctx.measureText(petName).width;
          if (tw > sw * q.w * 0.86) {
            size *= (sw * q.w * 0.86) / tw;
            ctx.font = `600 ${size}px Fraunces, Georgia, serif`;
          }
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          // carved look: a light edge below, the dark letters on top
          ctx.fillStyle = q.light;
          ctx.fillText(petName, size * 0.03, size * 0.07);
          ctx.fillStyle = q.ink;
          ctx.fillText(petName, 0, 0);
          ctx.restore();
        },
      });

      const now = performance.now();
      for (const p of placedRef.current) {
        // a new gift grows into place with a little overshoot
        let grow = 1;
        if (p.id === highlight.current.id && !reduce) {
          const k = Math.min(1, (now - highlight.current.at) / 900);
          const c1 = 1.70158, c3 = c1 + 1;
          grow = Math.max(0.01, 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2));
        }
        stand(p.sprite, p.x * view.squeeze, p.y, p.z, p.h, p.flip, p, { grow });
      }
      // occasions: candles in a ring on the anniversary, a cake by the resting place on the birthday
      const occ = extraRef.current.occasion;
      if (occ === "anniversary") {
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.35;
          stand("tealight", (L.x + Math.cos(a) * 1.5) * view.squeeze, 0, L.z + 0.25 + Math.sin(a) * 0.8, 0.36, i % 2 === 1, null);
        }
      } else if (occ === "birthday") {
        stand("cake", (L.x - 1.25) * view.squeeze, 0, L.z + 0.75, 0.42, false, null);
      }
      const gh = ghostRef.current;
      if (gh) stand(gh.sprite, gh.x * view.squeeze, gh.sprite in FLOAT ? FLOAT[gh.sprite] : 0, gh.z, gh.h, gh.flip, null, { alpha: reduce ? 0.8 : 0.62 + Math.sin(t / 300) * 0.18 });

      for (const c of contacts) c();
      list.sort((a, b) => b.depth - a.depth);
      for (const d of list) d.fn();
      hits.current = hitList.reverse();

      // birthday string lights hung across the crown, swaying a little in the wind
      if (occ === "birthday") {
        const sec = t / 1000;
        const sway = reduce ? 0 : windAt(sec - 1.5) * 0.12;
        const bulbs: { x: number; y: number; k: number; c: string }[] = [];
        const swings = [
          [-3.4, 5.9, 3.3, 5.5, 1.1],
          [-2.6, 4.5, 2.8, 4.8, 0.8],
        ];
        const BULB = ["#ffd27a", "#ff9e7a", "#fff2b8", "#a9e2ff", "#ffb3d1"];
        ctx.strokeStyle = "rgba(48,38,30,0.75)";
        ctx.lineWidth = mobile() ? 1 : 1.4;
        for (const [si, [x0, y0, x1, y1, sag]] of swings.entries()) {
          ctx.beginPath();
          const n = 26;
          for (let i = 0; i <= n; i++) {
            const u = i / n;
            const dip = 4 * u * (1 - u);
            const pt = P.project((x0 + (x1 - x0) * u + dip * sway) * view.squeeze, y0 + (y1 - y0) * u - sag * dip, TREE_Z + 0.9);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
            if (i % 2 === 1) bulbs.push({ x: pt.x, y: pt.y + 3, k: pt.k, c: BULB[(i + si * 2) % BULB.length] });
          }
          ctx.stroke();
        }
        lights.push(() => {
          ctx.globalCompositeOperation = "lighter";
          for (const [i, b] of bulbs.entries()) {
            const tw = reduce ? 0.9 : 0.7 + Math.sin(t / 500 + i * 1.7) * 0.3;
            const r = Math.max(6, b.k * 0.22) * (dark ? 1.5 : 1);
            ctx.globalAlpha = tw * (dark ? 0.95 : 0.55);
            ctx.drawImage(glow, b.x - r, b.y - r, r * 2, r * 2);
          }
          ctx.globalCompositeOperation = "source-over";
          for (const b of bulbs) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = b.c;
            ctx.beginPath();
            ctx.arc(b.x, b.y, Math.max(1.6, b.k * 0.045), 0, 6.283);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        });
      }

      // other visitors here right now: each a soft light drifting slowly over the grass
      const nv = extraRef.current.visitors;
      if (nv) {
        lights.push(() => {
          ctx.globalCompositeOperation = "lighter";
          for (let i = 0; i < nv; i++) {
            const sd = `v${i}`;
            const u = (reduce ? 0 : t / 1000) * (0.035 + rand(sd, 1) * 0.03) + rand(sd, 2) * 6.28;
            const wx = Math.sin(u) * 3.6 + Math.sin(u * 2.3 + i) * 0.8;
            const wz = 0.9 + Math.cos(u * 0.8 + i) * 1.6;
            const wy = 0.8 + Math.sin((reduce ? 0 : t) / 900 + i * 2) * 0.12;
            const pt = P.project(wx * view.squeeze, wy, wz);
            if (pt.depth <= 0.5) continue;
            const pulse = reduce ? 0.85 : 0.7 + Math.sin(t / 1300 + i) * 0.3;
            const r = pt.k * 0.5;
            ctx.globalAlpha = pulse * (dark ? 0.9 : 0.6);
            ctx.drawImage(glow, pt.x - r, pt.y - r, r * 2, r * 2);
            ctx.globalAlpha = pulse;
            ctx.drawImage(firefly, pt.x - r * 0.3, pt.y - r * 0.3, r * 0.6, r * 0.6);
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-over";
        });
      }

      // dusk and night: shade the whole painting, then let the lights through
      const shade = SHADE[tod];
      if (shade) {
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
        if (tod === "night") {
          // a few stars above the hills
          ctx.fillStyle = "rgba(255,250,235,0.9)";
          for (let i = 0; i < 46; i++) {
            const sx = rand(`s${i}`, 1) * W, sy = rand(`s${i}`, 2) * P.horizon * 0.8;
            ctx.globalAlpha = reduce ? 0.7 : 0.35 + Math.abs(Math.sin(t / (900 + i * 37) + i)) * 0.6;
            ctx.fillRect(sx, sy, 1.6, 1.6);
          }
          ctx.globalAlpha = 1;
        }
      }
      for (const l of lights) l();

      // butterflies wander the whole screen by day, each on its own slow looping path
      const nb = tod === "night" ? 0 : skyRef.current.butterflies;
      for (let i = 0; i < nb; i++) {
        const img = sprite(`butterfly-${(i % 3) + 1}`, season, onReady);
        if (!img) continue;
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
        const bh = (size * img.naturalHeight) / img.naturalWidth;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t / 600 + a2) * 0.15);
        ctx.scale((heading < 0 ? -1 : 1) * flap, 1);
        ctx.drawImage(img, -size / 2, -bh / 2, size, bh);
        ctx.restore();
      }

      // weather: snow, petals or leaves; at night (outside winter) fireflies drift over the grass
      if (!reduce) {
        const dt = Math.min(64, t - lastDraw) / 1000;
        const flies = tod === "night" && season !== "winter";
        if (flies) ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = style.color;
        for (const m of motes) {
          if (flies) {
            const x = m.x + Math.sin(t / 2100 + m.ph) * 40;
            const y = P.horizon + (m.y / H) * (H - P.horizon) + Math.cos(t / 1700 + m.ph) * 18;
            ctx.globalAlpha = Math.max(0, Math.sin(t / 700 + m.ph * 3));
            ctx.drawImage(firefly, x - 7, y - 7, 14, 14);
            continue;
          }
          m.y += style.fall * m.v * dt;
          // blown sideways, harder in a gust
          m.x += Math.sin(t / 1300 + m.ph) * 0.3 + windAt(t / 1000) * (season === "winter" ? 14 : 22) * m.v * dt;
          if (m.x > W + 6) m.x = -6;
          if (m.y > H + 6) m.y = -6;
          if (m.y < -6) m.y = H + 6;
          if (season === "summer") ctx.globalAlpha = 0.35 + Math.sin(t / 600 + m.ph) * 0.35;
          ctx.beginPath();
          if (season === "autumn" || season === "spring") ctx.ellipse(m.x, m.y, m.s * 1.6, m.s, m.ph + t / 900, 0, 6.283);
          else ctx.arc(m.x, m.y, m.s, 0, 6.283);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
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
        // reveal the garden in one go once its art is in, never piece by piece
        if (!revealAt) revealAt = t;
        if (missing === 0 || t - revealAt > 3500) setReady(true);
        else if (reduce) dirty.current = true;
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    /* ---- input: tap or hover to see who left a gift; tap or drag to place ---- */
    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hitAt = (x: number, y: number) => hits.current.find((h) => x >= h.x + h.w * 0.15 && x <= h.x + h.w * 0.85 && y >= h.y + h.h * 0.1 && y <= h.y + h.h);
    const pickAt = (x: number, y: number) => {
      const g = lastP?.ground(x, y);
      if (!g || !pickRef.current) return;
      pickRef.current(Math.max(-GARDEN_BOUNDS.x, Math.min(GARDEN_BOUNDS.x, g.x / view.squeeze)), Math.max(GARDEN_BOUNDS.zMin, Math.min(GARDEN_BOUNDS.zMax, g.z)));
    };
    const show = (hit: ReturnType<typeof hitAt>) => {
      const g = hit?.p.gift;
      if (!hit || !g) return setTip(null);
      const def = giftByKind(g.kind);
      const what = g.kind === "flower" ? `planted a ${(flowerVariants.find((f) => f.id === g.variant)?.label ?? "flower").toLowerCase()}` : `left ${(def?.label ?? "a gift").replace(/^A /, "a ").replace(/^Leave a /, "a ")}`;
      setTip((cur) => (cur?.id === g.id ? cur : { id: g.id, x: hit.x + hit.w / 2, y: hit.y + hit.h * 0.08, name: g.giver_name, what, note: g.note ?? "", at: g.created_at }));
    };
    let pressing = false;
    function down(e: PointerEvent) {
      if (!pickRef.current) return;
      pressing = true;
      el.setPointerCapture(e.pointerId);
      const p = local(e);
      pickAt(p.x, p.y);
    }
    function move(e: PointerEvent) {
      const p = local(e);
      if (pickRef.current) {
        if (pressing) pickAt(p.x, p.y);
        return;
      }
      if (e.pointerType !== "mouse") return;
      const hit = hitAt(p.x, p.y);
      el.style.cursor = hit ? "pointer" : "";
      show(hit);
    }
    function up(e: PointerEvent) {
      if (pickRef.current) {
        pressing = false;
        return;
      }
      if (e.pointerType === "mouse") return;
      const p = local(e);
      show(hitAt(p.x, p.y));
    }
    const cancel = () => (pressing = false);
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !pressing) setTip(null);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("pointerleave", leave);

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
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerleave", leave);
    };
  }, [season, centerpiece, petName, resting, topPad]);


  return (
    <div ref={wrap} className="absolute inset-0 select-none overflow-hidden bg-[#cfe0c4]">
      {/* painted backdrop for first paint and for visitors without JavaScript */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={gardenSrc(`scene-${season}-m`)}
        alt={`${petName}'s memorial garden in ${season}: a quiet meadow with an old oak tree and gifts left by friends.`}
        className={`absolute inset-0 h-full w-full object-cover blur-[2px] transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
      />
      <canvas
        ref={canvas}
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ease-out ${ready ? "opacity-100" : "opacity-0"} ${onPick ? "cursor-crosshair touch-none" : ""}`}
        aria-hidden="true"
      />
      {tip ? <Bubble tip={tip} width={wrap.current?.clientWidth ?? 400} onClose={() => setTip(null)} /> : null}
    </div>
  );
}

/** Who left a gift, shown like a chat message with its tail pointing at the gift. */
function Bubble({
  tip,
  width,
  onClose,
}: {
  tip: { x: number; y: number; name: string; what: string; note: string; at: string };
  width: number;
  onClose: () => void;
}) {
  const W = 272;
  const left = Math.max(12, Math.min(tip.x - W / 2, width - W - 12));
  const tail = Math.max(22, Math.min(tip.x - left, W - 22));
  const date = new Date(tip.at);
  const when = Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "";
  return (
    <div
      role="status"
      className="tw-bubble absolute z-10"
      style={{ left, top: Math.max(12, tip.y - 14), width: W, transform: "translateY(-100%)" }}
    >
      <div className="relative rounded-2xl border border-white/70 bg-cream/95 p-3 shadow-[0_14px_36px_rgba(58,34,69,0.22)] backdrop-blur-md">
        <div className="flex items-start gap-2.5">
          <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sage-soft title-4 text-ink">
            {tip.name.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-2">
              <span className="truncate title-4 text-ink">{tip.name}</span>
              <span className="shrink-0 caption-5 text-muted">{when}</span>
            </p>
            <p className="caption-4 text-ink-soft">{tip.what}</p>
            {tip.note ? <p className="mt-1.5 body-6 text-ink">{tip.note}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted hover:bg-sage-soft hover:text-ink">
            <span aria-hidden className="text-lg leading-none">×</span>
          </button>
        </div>
        {/* the tail */}
        <span
          aria-hidden
          className="absolute -bottom-[7px] h-3.5 w-3.5 rotate-45 border-b border-r border-white/70 bg-cream/95"
          style={{ left: tail - 7 }}
        />
      </div>
    </div>
  );
}
