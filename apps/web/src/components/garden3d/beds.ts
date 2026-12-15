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
  /** low tussocks of fine grass: x, z, height, spread, turn */
  tufts: [number, number, number, number, number][];
};

const HYDRANGEA: RGB[][] = [
  [lin("#8f7fd6"), lin("#b3a4ee")], // lilac
  [lin("#6f8fe0"), lin("#9fb6f2")], // blue
  [lin("#e48fb4"), lin("#f4b6cf")], // pink
  [lin("#f2efe6"), lin("#dfe9d0")], // white turning green
];
const SHRUB_GREENS: RGB[] = [lin("#3a6a2c"), lin("#467a34"), lin("#335c28"), lin("#558a40")];

export function planBeds(
  trunk: THREE.Vector3,
  cp: { x: number; z: number },
  low: boolean,
  pathX: (z: number) => number,
  posts: { x: number; z: number }[],
): BedPlan {
  const r = new Rng(77);
  const plan: BedPlan = { shrubs: [], shrubCol: [], florets: [], floretCol: [], daisies: [], daisyCol: [], stones: [], stoneCol: [], clears: [], tufts: [] };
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
  // ---------------------------------------------------------------- tufts, and the flowers in them
  const SMALL: RGB[] = [lin("#ffffff"), lin("#b9ccf2"), lin("#f4b8cc"), lin("#fff2c4")];
  const tuft = (x: number, z: number, h: number, flowers = 0) => {
    plan.tufts.push([x, z, h, h * r.range(1.1, 1.5), r.range(0, Math.PI * 2)]);
    for (let i = 0; i < flowers; i++) {
      const a = r.range(0, Math.PI * 2),
        d = r.range(0, h * 0.5);
      const col = SMALL[Math.floor(r.next() * SMALL.length)];
      const p = V(x + Math.cos(a) * d, h * r.range(0.85, 1.25), z + Math.sin(a) * d);
      if (r.next() < 0.5) {
        plan.daisies.push(card(p, V(r.range(-0.4, 0.4), 1, r.range(-0.4, 0.4)), r.range(0.04, 0.055)));
        plan.daisyCol.push(col);
      } else {
        plan.florets.push(card(p, V(r.range(-0.4, 0.4), 1, r.range(-0.4, 0.4)), r.range(0.035, 0.05)));
        plan.floretCol.push(col);
      }
    }
  };
  // along the path: soft mounds of grass where the lawn meets the setts, uneven in size and
  // spacing as if they had seeded themselves, a few spilling over the outer stones
  for (const side of [-1, 1]) {
    let z = cp.z + 0.8 + r.range(0, 0.2);
    while (z < cp.z + 8.5) {
      const big = r.next() < 0.3;
      const x = pathX(z) + side * (r.range(0.7, 0.95) + (big ? 0.06 : 0));
      if (!posts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.2) && r.next() > 0.12) {
        tuft(x, z, big ? r.range(0.22, 0.32) : r.range(0.11, 0.2), r.next() < 0.3 ? 1 + Math.floor(r.next() * 3) : 0);
        // small mounds often grow in twos and threes
        if (r.next() < 0.45) tuft(x + side * r.range(0.06, 0.16), z + r.range(-0.12, 0.12), r.range(0.08, 0.15), 0);
      }
      z += r.range(0.18, 0.55);
    }
  }
  // round the foot of the headstone's plinth, leaving the front open for gifts
  const HX = 0.76,
    HZ = 0.31;
  for (let t = 0; t < 1; t += 0.022) {
    const per = 2 * (HX + HZ) * 2;
    let d = t * per,
      x = 0,
      z = 0;
    if (d < 2 * HX) [x, z] = [-HX + d, -HZ];
    else if ((d -= 2 * HX) < 2 * HZ) [x, z] = [HX, -HZ + d];
    else if ((d -= 2 * HZ) < 2 * HX) [x, z] = [HX - d, HZ];
    else [x, z] = [-HX, HZ - (d - 2 * HX)];
    if (z > 0 && Math.abs(x) < 0.5) continue;
    tuft(cp.x + x + r.range(-0.03, 0.03), cp.z + z + r.range(-0.03, 0.03), r.range(0.12, 0.19), r.next() < 0.3 ? 1 : 0);
  }
  // grass grown up round the lamp posts
  for (const p of posts)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + r.range(-0.3, 0.3);
      tuft(p.x + Math.cos(a) * 0.13, p.z + Math.sin(a) * 0.13, r.range(0.14, 0.22), i === 2 ? 2 : 0);
    }
  return plan;
}

/**
 * One tussock: eighteen fine blades fanning out from a point, darker at the root and paler at
 * the tip, each bent over a little. Unit height, about unit spread; instances scale it.
 */
export function tuftGeometry() {
  const r = new Rng(9);
  const pos: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  // forty fine blades: the inner ones stand up, the outer ones arch over and out, so the clump
  // reads as one soft mound rather than a handful of spikes
  const B = 40;
  for (let b = 0; b < B; b++) {
    const ring = Math.sqrt(r.next());
    const a = r.range(0, Math.PI * 2),
      lean = 0.1 + ring * r.range(0.45, 0.95),
      h = (1 - ring * 0.35) * r.range(0.75, 1),
      w = r.range(0.016, 0.028);
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const sx = -dz * w,
      sz = dx * w;
    const base = pos.length / 3;
    const S = 4;
    const tone = r.range(0.85, 1.12),
      dry = r.next() < 0.12 ? 1 : 0;
    for (let k = 0; k <= S; k++) {
      const t = k / S;
      const out = ring * 0.12 + lean * t * t * h * 0.9,
        y = h * (t - 0.5 * lean * t * t * t),
        taper = k === S ? 0.05 : 1 - t * 0.7;
      const cx = dx * out,
        cz = dz * out;
      pos.push(cx - sx * taper, y, cz - sz * taper, cx + sx * taper, y, cz + sz * taper);
      // dark and blue-green deep in the clump, paler and yellower at the tips; the odd dry blade
      const k2 = (0.32 + 0.68 * t) * tone;
      for (let e = 0; e < 2; e++) col.push(k2 * (1 + 0.25 * t + dry * 0.5), k2 * (1.02 + 0.08 * t + dry * 0.2), k2 * (0.86 - 0.1 * t));
    }
    for (let k = 0; k < S; k++) {
      const v = base + k * 2;
      idx.push(v, v + 1, v + 3, v, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // light the blades as if their faces turned up to the sky, as grass reads
  const n = new Float32Array((pos.length / 3) * 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const v = V(pos[i * 3] * 0.6, 1, pos[i * 3 + 2] * 0.6).normalize();
    n.set([v.x, v.y, v.z], i * 3);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
  return g;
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
