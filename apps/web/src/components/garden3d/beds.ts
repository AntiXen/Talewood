import * as THREE from "three";
import type { Leaf } from "./tree";
import { lin, Rng } from "./util";

// The planted part of the garden: an oval of small rounded stones around the oak with a border
// of shrubs and flowers just inside it, and two beds either side of the resting place.
//
// Everything here is a plan of positions; scene.ts turns it into a handful of instanced meshes
// (shrub leaves, florets, daisies, stones), so a few thousand flowers cost a few draw calls.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type RGB = [number, number, number];

export type BedPlan = {
  shrubs: Leaf[];
  shrubCol: RGB[];
  florets: Leaf[];
  floretCol: RGB[];
  daisies: Leaf[];
  daisyCol: RGB[];
  stones: THREE.Matrix4[];
  stoneCol: RGB[];
  /** where the grass should lie low: x, z, radius, height kept */
  clears: [number, number, number, number][];
};

const HYDRANGEA: RGB[][] = [
  [lin("#8f7fd6"), lin("#b3a4ee")], // lilac
  [lin("#6f8fe0"), lin("#9fb6f2")], // blue
  [lin("#e48fb4"), lin("#f4b6cf")], // pink
  [lin("#f2efe6"), lin("#dfe9d0")], // white turning green
];
const SHRUB_GREENS: RGB[] = [lin("#3a6a2c"), lin("#467a34"), lin("#335c28"), lin("#558a40")];

export function planBeds(trunk: THREE.Vector3, cp: { x: number; z: number }, low: boolean): BedPlan {
  const r = new Rng(77);
  const plan: BedPlan = { shrubs: [], shrubCol: [], florets: [], floretCol: [], daisies: [], daisyCol: [], stones: [], stoneCol: [], clears: [] };
  const k = low ? 0.6 : 1;

  const card = (p: THREE.Vector3, n: THREE.Vector3, size: number, hue = r.next()): Leaf => {
    const nn = n.clone().normalize();
    const u = new THREE.Vector3().crossVectors(nn, V(r.range(-1, 1), r.range(-0.3, 0.3), r.range(-1, 1))).normalize();
    return { p, n: nn, u, size, hue };
  };
  const onDome = (c: THREE.Vector3, R: number, H: number, upOnly = 0.1) => {
    for (;;) {
      const d = V(r.range(-1, 1), r.range(-upOnly, 1), r.range(-1, 1));
      if (d.lengthSq() > 1 || d.lengthSq() < 0.05) continue;
      d.normalize();
      const s = r.range(0.72, 1);
      return { p: c.clone().add(V(d.x * R * s, Math.max(0, d.y) * H * s + 0.05, d.z * R * s)), d };
    }
  };

  // ---------------------------------------------------------------- plants
  const shrub = (c: THREE.Vector3, R: number, H: number) => {
    const n = Math.round(40 * k * (R / 0.55) * (R / 0.55));
    const g = SHRUB_GREENS[Math.floor(r.next() * SHRUB_GREENS.length)];
    for (let i = 0; i < n; i++) {
      const { p, d } = onDome(c, R, H, 0.25);
      plan.shrubs.push(card(p, d.clone().add(V(0, 0.5, 0)), r.range(0.75, 1.15)));
      const t = r.range(0.85, 1.12);
      plan.shrubCol.push([g[0] * t, g[1] * t, g[2] * t]);
    }
    plan.clears.push([c.x, c.z, R + 0.25, 0.3]);
  };
  const hydrangea = (c: THREE.Vector3, R: number, H: number) => {
    shrub(c, R, H);
    const pal = HYDRANGEA[Math.floor(r.next() * HYDRANGEA.length)];
    const heads = Math.round((7 + r.next() * 4) * (R / 0.6));
    for (let h = 0; h < heads; h++) {
      const { p: hc, d: hd } = onDome(c, R * 1.02, H * 1.02, -0.2);
      const HR = r.range(0.15, 0.21);
      const per = Math.round(24 * k);
      for (let i = 0; i < per; i++) {
        const d = V(r.range(-1, 1), r.range(-0.6, 1), r.range(-1, 1)).normalize();
        plan.florets.push(card(hc.clone().addScaledVector(d, HR * r.range(0.75, 1)), d.clone().add(hd).add(V(0, 0.3, 0)), r.range(0.075, 0.1)));
        const t = r.next();
        plan.floretCol.push([pal[0][0] + (pal[1][0] - pal[0][0]) * t, pal[0][1] + (pal[1][1] - pal[0][1]) * t, pal[0][2] + (pal[1][2] - pal[0][2]) * t]);
      }
    }
  };
  const daisyClump = (c: THREE.Vector3, R: number, col: RGB) => {
    shrub(c, R, R * 0.7);
    const n = Math.round(34 * k * (R / 0.45));
    for (let i = 0; i < n; i++) {
      const { p, d } = onDome(c, R * 1.05, R * 0.78, 0.2);
      plan.daisies.push(card(p.add(V(0, 0.03, 0)), d.clone().add(V(0, 1.6, 0)), r.range(0.085, 0.115)));
      const t = r.range(0.9, 1.05);
      plan.daisyCol.push([col[0] * t, col[1] * t, col[2] * t]);
    }
  };
  const salvia = (c: THREE.Vector3, R: number) => {
    shrub(c, R, R * 0.6);
    const spikes = Math.round(12 * k * (R / 0.4));
    const col: RGB = r.next() < 0.5 ? lin("#6a4fb8") : lin("#8c5fc4");
    for (let s = 0; s < spikes; s++) {
      const a = r.range(0, Math.PI * 2),
        rr = R * Math.sqrt(r.next()) * 0.8;
      const base = c.clone().add(V(Math.cos(a) * rr, R * 0.45, Math.sin(a) * rr));
      const L = r.range(0.32, 0.5);
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const p = base.clone().add(V(0, t * L, 0));
        plan.florets.push(card(p, V(r.range(-1, 1), 0.4, r.range(-1, 1)), 0.05 * (1 - t * 0.45)));
        plan.floretCol.push([col[0] * (0.85 + t * 0.3), col[1] * (0.85 + t * 0.3), col[2] * (0.85 + t * 0.3)]);
      }
    }
  };
  const WHITE: RGB = lin("#ffffff"),
    PINK: RGB = lin("#f2a3c2"),
    ROSE: RGB = lin("#e37aa0");
  const plantMix = (c: THREE.Vector3, i: number, big = 1) => {
    const kind = i % 5;
    if (kind === 0 || kind === 3) hydrangea(c, r.range(0.62, 0.82) * big, r.range(0.7, 0.95) * big);
    else if (kind === 1) daisyClump(c, r.range(0.45, 0.58) * big, r.next() < 0.6 ? WHITE : PINK);
    else if (kind === 2) salvia(c, r.range(0.4, 0.5) * big);
    else daisyClump(c, r.range(0.42, 0.52) * big, ROSE);
  };

  // ---------------------------------------------------------------- the stone oval round the oak
  const C = trunk.clone().add(V(0, 0, 0.4));
  const RX = 5.1,
    RZ = 4.5;
  const ring = (u: number, s = 1) => V(C.x + Math.cos(u) * RX * s, 0, C.z + Math.sin(u) * RZ * s);
  const per = 2 * Math.PI * Math.sqrt((RX * RX + RZ * RZ) / 2);
  const nStones = Math.round(per / 0.2);
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  for (let i = 0; i < nStones; i++) {
    const u = (i / nStones) * Math.PI * 2 + r.range(-0.004, 0.004);
    const p = ring(u, r.range(0.995, 1.01));
    const w = r.range(0.11, 0.16),
      h = r.range(0.06, 0.1),
      d = r.range(0.09, 0.13);
    e.set(r.range(-0.15, 0.15), -u + r.range(-0.4, 0.4), r.range(-0.15, 0.15));
    q.setFromEuler(e);
    m.compose(p.setY(h * 0.35), q, V(w, h, d));
    plan.stones.push(m.clone());
    const g = r.range(0.3, 0.44);
    plan.stoneCol.push([g * r.range(0.95, 1.08), g * r.range(0.93, 1.02), g * r.range(0.86, 0.96)]);
  }
  // shrubs and flowers set just inside the stones
  // two staggered rows, so the border reads as one deep, full planting
  const nPlants = Math.round(per / 1.0);
  for (let i = 0; i < nPlants; i++) {
    const u = (i / nPlants) * Math.PI * 2 + r.range(-0.04, 0.04);
    plantMix(ring(u, 0.88), i + Math.floor(r.next() * 2));
    if (i % 2 === 0) plantMix(ring(u + Math.PI / nPlants, 0.74), i + 3, 1.15);
  }

  // ---------------------------------------------------------------- beds beside the resting place
  for (const side of [-1, 1]) {
    const bc = V(cp.x + side * 2.25, 0, cp.z - 0.95);
    const spots: [number, number, number][] = [
      [0, -0.35, 1.1],
      [side * 0.85, 0.15, 0.95],
      [-side * 0.7, 0.3, 0.8],
      [side * 0.2, 0.55, 0.7],
      [side * 1.35, 0.6, 0.75],
      [-side * 0.2, -0.95, 0.9],
    ];
    spots.forEach(([dx, dz, big], i) => plantMix(bc.clone().add(V(dx, 0, dz)), i + (side > 0 ? 2 : 0), big * 1.1));
  }
  return plan;
}

/** A small rounded field stone: a squashed, lumpy icosphere with flat-ish underside. */
export function stoneGeometry() {
  const g = new THREE.IcosahedronGeometry(0.5, 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const r = new Rng(5);
  const bumps = Array.from({ length: 6 }, () => V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize());
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    let k = 1;
    for (const b of bumps) k += 0.06 * Math.max(0, n.dot(b)) ** 3;
    v.multiplyScalar(k);
    if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
