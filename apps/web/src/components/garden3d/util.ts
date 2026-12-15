// Small deterministic helpers shared by every part of the 3D garden.
// The same seed always grows the same tree and scatters the same grass.

export function hash32(x: number) {
  x |= 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
export const hash1 = (i: number) => (hash32(i) >>> 8) / 16777216;
export const h2 = (i: number, j: number) => hash1(Math.imul(i, 557771) + Math.imul(j, 797177));

export class Rng {
  private i: number;
  constructor(seed: number) {
    this.i = seed >>> 0;
  }
  next() {
    return hash1(this.i++);
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
}

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const sat = (x: number) => clamp(x, 0, 1);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const s = (x: number) => x * x * (3 - 2 * x);
export function n2(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y);
  const u = s(x - a),
    v = s(y - b);
  return mix(mix(h2(a, b), h2(a + 1, b), u), mix(h2(a, b + 1), h2(a + 1, b + 1), u), v);
}
export function fbm(x: number, y: number, n = 5) {
  let t = 0,
    a = 0.5;
  for (let i = 0; i < n; i++) {
    t += a * n2(x, y);
    const j = 1.741 * x - 1.07 * y;
    y = 1.07 * x + 1.741 * y;
    x = j;
    a *= 0.5;
  }
  return t;
}

/** Linear colour from a hex string, so lighting maths stays physical. */
export function lin(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  const c = (k: number) => Math.pow(((v >> k) & 255) / 255, 2.2);
  return [c(16), c(8), c(0)];
}
