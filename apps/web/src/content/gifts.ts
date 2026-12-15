/** What visitors can leave in a memorial garden. Free gifts are always free; premium gifts open with checkout.
 * `sprite` is the file in /public/garden; `size` is its height in garden metres. */
export type GiftKind =
  | "flower" | "candle" | "tealight" | "porchlight" | "heart" | "bouquet" | "wreath" | "pawstone" | "frame" | "pinwheel"
  | "ball" | "rope" | "mouse" | "bone" | "bowl" | "collar"
  | "butterflies" | "lantern" | "cake" | "rainbow" | "birdbath" | "chime" | "statue" | "bench";

export type GiftGroup = "plant" | "light" | "keepsake" | "toy" | "special";

/** Flowers that can be planted, each painted in four growth stages. `height` is the grown plant in
 * metres, close to real life (tulips stay low, sunflowers stand taller than a person's shoulder). */
export const flowerVariants = [
  { id: "rose", label: "Rose", petal: "#e2607f", center: "#9a2f4e", height: 1.05 },
  { id: "tulip", label: "Tulip", petal: "#f08a3d", center: "#c4552d", height: 0.5 },
  { id: "daisy", label: "Daisy", petal: "#fffaf0", center: "#f2b93b", height: 0.62 },
  { id: "sunflower", label: "Sunflower", petal: "#f5c02c", center: "#6b3f1d", height: 1.95 },
  { id: "forgetmenot", label: "Forget me not", petal: "#7fa9e6", center: "#f4e08a", height: 0.38 },
  { id: "lavender", label: "Lavender", petal: "#9b84c9", center: "#6d5a9c", height: 0.72 },
] as const;
export type FlowerVariant = (typeof flowerVariants)[number]["id"];

export type GiftDef = { kind: GiftKind; label: string; description: string; premium: boolean; group: GiftGroup; sprite: string; size: number; light?: boolean };

export const gifts: GiftDef[] = [
  { kind: "flower", label: "Plant a flower", description: "Planted as a bud. It grows and opens over seven days.", premium: false, group: "plant", sprite: "flower-rose-3", size: 0.65 },
  { kind: "bouquet", label: "A bouquet", description: "Wildflowers tied with twine.", premium: false, group: "plant", sprite: "bouquet", size: 0.55 },
  { kind: "wreath", label: "A wreath", description: "A ring of twigs and small flowers.", premium: false, group: "plant", sprite: "wreath", size: 0.5 },
  { kind: "candle", label: "A candle", description: "A small light that stays lit.", premium: false, group: "light", sprite: "candle", size: 0.42, light: true },
  { kind: "tealight", label: "A tea light", description: "A little flame in a glass jar.", premium: false, group: "light", sprite: "tealight", size: 0.34, light: true },
  { kind: "porchlight", label: "Leave a lantern lit", description: "An old brass lantern with a candle in it, for whenever they come home.", premium: false, group: "light", sprite: "porchlight", size: 1.25, light: true },
  { kind: "heart", label: "A heart stone", description: "A simple way to say you were here.", premium: false, group: "keepsake", sprite: "heart", size: 0.3 },
  { kind: "pawstone", label: "A paw print stone", description: "A stepping stone with a paw print.", premium: false, group: "keepsake", sprite: "pawstone", size: 0.24 },
  { kind: "frame", label: "A little frame", description: "An empty frame, for a picture you keep in mind.", premium: false, group: "keepsake", sprite: "frame", size: 0.42 },
  { kind: "pinwheel", label: "A pinwheel", description: "It turns when the wind comes through.", premium: false, group: "keepsake", sprite: "pinwheel", size: 0.75 },
  { kind: "ball", label: "A tennis ball", description: "For the one who always brought it back.", premium: false, group: "toy", sprite: "ball", size: 0.2 },
  { kind: "rope", label: "A rope toy", description: "For tug of war.", premium: false, group: "toy", sprite: "rope", size: 0.26 },
  { kind: "mouse", label: "A toy mouse", description: "For the hunter of the house.", premium: false, group: "toy", sprite: "mouse", size: 0.16 },
  { kind: "bone", label: "A treat", description: "A biscuit for a good friend.", premium: false, group: "toy", sprite: "bone", size: 0.17 },
  { kind: "bowl", label: "A food bowl", description: "Their bowl, filled one more time.", premium: false, group: "toy", sprite: "bowl", size: 0.18 },
  { kind: "collar", label: "A collar", description: "A collar with a blank tag.", premium: false, group: "toy", sprite: "collar", size: 0.24 },
  { kind: "butterflies", label: "Butterflies", description: "A few butterflies that drift around the garden.", premium: true, group: "special", sprite: "butterflies", size: 0.6 },
  { kind: "lantern", label: "A sky lantern", description: "A glowing lantern that floats above the tree.", premium: true, group: "special", sprite: "skylantern", size: 0.6, light: true },
  { kind: "cake", label: "A birthday cake", description: "For their birthday, with a candle on top.", premium: true, group: "special", sprite: "cake", size: 0.42, light: true },
  { kind: "rainbow", label: "A rainbow", description: "A soft rainbow beside the tree.", premium: true, group: "special", sprite: "rainbow", size: 1.3 },
  { kind: "birdbath", label: "A bird bath", description: "Water for the birds who visit.", premium: true, group: "special", sprite: "birdbath", size: 0.95 },
  { kind: "chime", label: "A wind chime", description: "Hangs on a hook and sways in the breeze.", premium: true, group: "special", sprite: "chime", size: 1.6 },
  { kind: "statue", label: "A stone cat statue", description: "A weathered stone cat, keeping watch by the tree.", premium: true, group: "special", sprite: "statue", size: 0.66 },
  { kind: "bench", label: "A bench", description: "A place to sit for a while.", premium: true, group: "special", sprite: "bench", size: 1.35 },
];

export const giftGroups: { id: GiftGroup; label: string }[] = [
  { id: "plant", label: "Flowers" },
  { id: "light", label: "Lights" },
  { id: "keepsake", label: "Keepsakes" },
  { id: "toy", label: "Toys and treats" },
  { id: "special", label: "Something special" },
];

/** The resting place under the tree, chosen by the family. `plaque` marks where the name is carved. */
export const centerpieces = [
  { id: "mound", label: "A grass mound", description: "Soft grass with a small wooden sign.", plaque: { x: 0.61, y: 0.115, w: 0.22, rot: 0.17, ink: "#2a1a0e", light: "rgba(255,236,200,0.6)" } },
  { id: "headstone", label: "A headstone", description: "A rounded stone with a plaque.", plaque: { x: 0.575, y: 0.27, w: 0.19, rot: 0.14, ink: "#2b1e12", light: "rgba(255,246,225,0.75)" } },
  { id: "slate", label: "A slate in the moss", description: "A flat stone among ferns.", plaque: { x: 0.5, y: 0.6, w: 0.36, rot: 0.2, ink: "#f4f1ea", light: "rgba(20,24,28,0.55)" } },
  { id: "riverstone", label: "River stones", description: "A mound edged with smooth stones.", plaque: null },
  { id: "stonebed", label: "A stone bed", description: "A bed bordered with cut stone.", plaque: null },
  { id: "flowerbed", label: "A bed of flowers", description: "Covered in small white and pink flowers.", plaque: null },
  { id: "heart", label: "A heart of flowers", description: "A heart shaped bed with a pebble border.", plaque: null },
  { id: "pebble", label: "A pebble circle", description: "White pebbles around a small lantern.", plaque: null },
] as const;
export type CenterpieceId = (typeof centerpieces)[number]["id"];
export const centerpieceById = (id: string) => centerpieces.find((c) => c.id === id) ?? centerpieces[0];

export const giftByKind = (k: string) => gifts.find((g) => g.kind === k);
export const lightSprites = new Set(gifts.filter((g) => g.light).map((g) => g.sprite));

export const gardenThemes = [
  { id: "park", label: "A quiet park", description: "Rolling grass, an old oak and a path." },
] as const;
export type GardenTheme = (typeof gardenThemes)[number]["id"];

export type Season = "spring" | "summer" | "autumn" | "winter";

/** Season for today where the owner lives. Hemispheres are opposite. */
export function seasonFor(hemisphere: string, date = new Date()): Season {
  const m = date.getUTCMonth(); // 0 = January
  const north: Season[] = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
  const s = north[m];
  if (hemisphere !== "south") return s;
  return ({ winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" } as const)[s];
}

/** 0 = bud, 1 = opening, 2 = half open, 3 = full bloom. Flowers take seven days to open. */
export function bloomStage(createdAt: string, now = Date.now()): 0 | 1 | 2 | 3 {
  const days = (now - new Date(createdAt).getTime()) / 86_400_000;
  if (days < 1) return 0;
  if (days < 3) return 1;
  if (days < 7) return 2;
  return 3;
}

export const GIFT_LIMITS = { name: 60, note: 140, perVisitorSeconds: 15, voiceSeconds: 20, voiceBytes: 1_500_000 };

/** Where things can stand in the garden, in garden metres. The tree trunk is at z = -2. */
export const GARDEN_BOUNDS = { x: 5.6, zMin: -1.2, zMax: 4.6 };
export const CENTERPIECE_BOUNDS = { x: 2.6, zMin: -0.9, zMax: 2.4 };
/** Which way the resting place faces. Left is how the art is painted; right is its mirror; front needs its own art. */
export type Facing = "left" | "front" | "right";
export type GardenLayout = { cp: { x: number; z: number; face: Facing } };
export const DEFAULT_LAYOUT: GardenLayout = { cp: { x: 0, z: 0.1, face: "left" } };

const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** Reads a stored or submitted layout, keeping every value inside the garden. */
export function parseLayout(raw: unknown): GardenLayout {
  let o: unknown = raw;
  if (typeof raw === "string") {
    try {
      o = JSON.parse(raw);
    } catch {
      o = {};
    }
  }
  const cp = (o && typeof o === "object" && "cp" in o ? (o as { cp: Record<string, unknown> }).cp : {}) ?? {};
  return {
    cp: {
      x: Math.round(clamp(cp.x, -CENTERPIECE_BOUNDS.x, CENTERPIECE_BOUNDS.x, 0) * 100) / 100,
      z: Math.round(clamp(cp.z, CENTERPIECE_BOUNDS.zMin, CENTERPIECE_BOUNDS.zMax, 0.1) * 100) / 100,
      // older layouts stored a flip flag
      face: cp.face === "front" || cp.face === "right" || cp.face === "left" ? cp.face : cp.flip === true ? "right" : "left",
    },
  };
}

export function clampSpot(x: unknown, z: unknown): { x: number; z: number } | null {
  if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { x: Math.round(clamp(x, -GARDEN_BOUNDS.x, GARDEN_BOUNDS.x, 0) * 100) / 100, z: Math.round(clamp(z, GARDEN_BOUNDS.zMin, GARDEN_BOUNDS.zMax, 1) * 100) / 100 };
}
