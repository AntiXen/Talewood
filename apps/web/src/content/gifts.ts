/** What visitors can leave in a memorial garden. Free gifts are always free; premium gifts open with checkout. */
export type GiftKind = "flower" | "candle" | "heart" | "porchlight" | "butterflies" | "lantern" | "cake" | "rainbow";

export const flowerVariants = [
  { id: "rose", label: "Rose", petal: "#e0607e", center: "#8f2f4a" },
  { id: "tulip", label: "Tulip", petal: "#f08a5d", center: "#c4552d" },
  { id: "daisy", label: "Daisy", petal: "#fffaf0", center: "#f2b93b" },
  { id: "sunflower", label: "Sunflower", petal: "#f7c434", center: "#6b3d1f" },
  { id: "forgetmenot", label: "Forget me not", petal: "#7aa7e0", center: "#f7e27a" },
  { id: "lavender", label: "Lavender", petal: "#a98bd6", center: "#7d5fb0" },
] as const;
export type FlowerVariant = (typeof flowerVariants)[number]["id"];

export const gifts: { kind: GiftKind; label: string; description: string; premium: boolean }[] = [
  { kind: "flower", label: "A flower", description: "Planted as a bud. It opens over the next seven days.", premium: false },
  { kind: "candle", label: "A candle", description: "A small light that stays lit.", premium: false },
  { kind: "heart", label: "A heart", description: "A simple way to say you were here.", premium: false },
  { kind: "porchlight", label: "Leave a porchlight on", description: "A light by the path, for whenever they come home.", premium: false },
  { kind: "butterflies", label: "Butterflies", description: "A few butterflies that drift around the garden.", premium: true },
  { kind: "lantern", label: "A paper lantern", description: "A glowing lantern that rises slowly.", premium: true },
  { kind: "cake", label: "A birthday cake", description: "For their birthday, with a candle on top.", premium: true },
  { kind: "rainbow", label: "A rainbow", description: "A soft rainbow across the garden sky.", premium: true },
];

export const giftByKind = (k: string) => gifts.find((g) => g.kind === k);

export const gardenThemes = [
  { id: "park", label: "A quiet park", description: "Rolling grass, an old oak and a path." },
  { id: "sea", label: "By the sea", description: "Dune grass, sand and a calm horizon." },
  { id: "home", label: "A corner of home", description: "A window, a rug and pots on the sill." },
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
