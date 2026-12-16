import * as THREE from "three";
import type { Leaf } from "./tree";
import { lin, Rng } from "./util";
import { nicheCurve, onTerrace, ringWallLine, SB, terraceOutline } from "./storybook";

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
  /** black-eyed susans and their kin: a dark eye in a ring of rays */
  eyes: Leaf[];
  eyeCol: RGB[];
};

export type PathShape = {
  centre: (z: number) => number;
  halfWidth: (z: number) => number;
  /** the side path: from (ax, az) on the main path to (bx, bz) */
  branch: [number, number, number, number];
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
  path: PathShape,
  posts: { x: number; z: number }[],
  birdbath: { x: number; z: number },
  storybook = false,
): BedPlan {
  const r = new Rng(77);
  const plan: BedPlan = { shrubs: [], shrubCol: [], florets: [], floretCol: [], daisies: [], daisyCol: [], stones: [], stoneCol: [], clears: [], tufts: [], eyes: [], eyeCol: [] };
  const pathX = path.centre;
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
    const n = Math.round(40 * k * (storybook ? 2.4 : 1) * (R / 0.55) * (R / 0.55));
    const g = SHRUB_GREENS[Math.floor(r.next() * SHRUB_GREENS.length)];
    for (let i = 0; i < n; i++) {
      const { p, d } = onDome(c, R, H, 0.25);
      plan.shrubs.push(card(p, d.clone().add(V(0, 0.5, 0)), r.range(0.75, 1.15)));
      const t = r.range(0.85, 1.12);
      plan.shrubCol.push([g[0] * t, g[1] * t, g[2] * t]);
    }
    plan.clears.push([c.x, c.z, R + 0.25, 0.3]);
  };
  const hydrangea = (c: THREE.Vector3, R: number, H: number, palette = -1) => {
    shrub(c, R, H);
    const pal = HYDRANGEA[palette >= 0 ? palette : Math.floor(r.next() * HYDRANGEA.length)];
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
    const spikes = Math.round(16 * k * (R / 0.4));
    const col: RGB = r.next() < 0.5 ? lin("#6a4fb8") : lin("#8c5fc4");
    for (let s = 0; s < spikes; s++) {
      const a = r.range(0, Math.PI * 2),
        rr = R * Math.sqrt(r.next()) * 0.8;
      const base = c.clone().add(V(Math.cos(a) * rr, R * 0.45, Math.sin(a) * rr));
      const L = r.range(0.32, 0.5);
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const p = base.clone().add(V(0, t * L, 0));
        plan.florets.push(card(p, V(r.range(-1, 1), 0.4, r.range(-1, 1)), 0.062 * (1 - t * 0.45)));
        plan.floretCol.push([col[0] * (0.85 + t * 0.3), col[1] * (0.85 + t * 0.3), col[2] * (0.85 + t * 0.3)]);
      }
    }
  };
  const lavender = (c: THREE.Vector3, R: number) => {
    // grey-green cushions under a haze of tall purple-blue spikes
    const n = Math.round(30 * k * (R / 0.4) * (R / 0.4));
    for (let i = 0; i < n; i++) {
      const { p, d } = onDome(c, R, R * 0.55, 0.2);
      plan.shrubs.push(card(p, d.clone().add(V(0, 0.6, 0)), r.range(0.55, 0.85)));
      const t = r.range(0.9, 1.1);
      plan.shrubCol.push([0.13 * t, 0.19 * t, 0.12 * t]);
    }
    plan.clears.push([c.x, c.z, R + 0.2, 0.3]);
    const spikes = Math.round(28 * k * (R / 0.4));
    const col: RGB = r.next() < 0.5 ? lin("#7a68c8") : lin("#8f72cf");
    for (let s = 0; s < spikes; s++) {
      const a = r.range(0, Math.PI * 2),
        rr = R * Math.sqrt(r.next()) * 0.85;
      const base = c.clone().add(V(Math.cos(a) * rr, R * 0.4, Math.sin(a) * rr));
      const L = r.range(0.22, 0.34);
      const tilt = V(Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15).normalize();
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        plan.florets.push(card(base.clone().addScaledVector(tilt, 0.2 + t * L), V(r.range(-1, 1), 0.3, r.range(-1, 1)), 0.042 * (1 - t * 0.4)));
        plan.floretCol.push([col[0] * (0.85 + t * 0.3), col[1] * (0.85 + t * 0.3), col[2] * (0.85 + t * 0.3)]);
      }
    }
  };
  const susans = (c: THREE.Vector3, R: number) => {
    // black-eyed susans: a leafy clump carrying golden daisies with dark eyes
    shrub(c, R, R * 0.7);
    const n = Math.round(36 * k * (R / 0.45));
    for (let i = 0; i < n; i++) {
      const { p, d } = onDome(c, R * 1.05, R * 0.85, 0.1);
      plan.eyes.push(card(p.add(V(0, 0.06, 0)), d.clone().add(V(0, 1.2, 0)), r.range(0.1, 0.13)));
      const t = r.range(0.9, 1.05);
      const g = lin(r.next() < 0.8 ? "#f2b51c" : "#e8901a");
      plan.eyeCol.push([g[0] * t, g[1] * t, g[2] * t]);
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

  if (storybook) {
    planStorybook();
    return plan;
  }

  // ---------------------------------------------------------------- the painting's garden
  // Everything placed where the reference painting has it (see storybook.ts for the measuring).
  function planStorybook() {
    const T = V(trunk.x, 0, trunk.z);
    const BY = SB.bedY;
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler();
    const stone = (x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, g0: number, warm = 1) => {
      e.set(r.range(-0.05, 0.05), yaw + r.range(-0.1, 0.1), r.range(-0.05, 0.05));
      q.setFromEuler(e);
      m.compose(V(x, y, z), q, V(w, h, d));
      plan.stones.push(m.clone());
      const g = g0 * r.range(0.88, 1.12);
      plan.stoneCol.push([g * r.range(1.0, 1.06) * warm, g * r.range(0.97, 1.01), g * r.range(0.86, 0.93) / warm]);
    };
    // lay dry-stone courses along a line of points (x, z in world)
    const wallAlong = (line: [number, number][]) => {
      const cum = [0];
      for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      const L = cum[cum.length - 1];
      const at = (s: number) => {
        let i = 1;
        while (i < line.length - 1 && cum[i] < s) i++;
        const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
        const x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
          z = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t;
        return { x, z, yaw: -Math.atan2(line[i][1] - line[i - 1][1], line[i][0] - line[i - 1][0]) };
      };
      // four courses up to the measured 0.68 m; the top course is the coping
      const courses: [number, number, number, number, number][] = [
        [-0.04, 0.56, 0.24, 0.44, 0.16],
        [0.14, 0.5, 0.2, 0.42, 0.19],
        [0.3, 0.56, 0.2, 0.44, 0.21],
        [0.47, 0.62, 0.2, 0.5, 0.25],
      ];
      courses.forEach(([base, len, h, d, g0], k) => {
        let s = r.range(0, 0.15) + k * 0.13;
        while (s < L) {
          const w = len * r.range(0.8, 1.2);
          const p = at(Math.min(L, s));
          stone(p.x, base + 0.4 * h, p.z, p.yaw, w, h * r.range(0.85, 1.1), d * r.range(0.9, 1.1), g0, 1.06);
          s += w * 0.6;
        }
      });
    };
    const ring = ringWallLine(0.05).map(([x, z]) => [T.x + x, T.z + z] as [number, number]);
    wallAlong(ring);
    for (const side of [-1, 1]) {
      const nc = nicheCurve(side).map(([x, z]) => [cp.x + x, cp.z + z] as [number, number]);
      wallAlong(nc);
    }

    // the stone terrace: flags laid over it and a kerb of larger stones round the front
    const T2 = SB.terrace;
    for (let gx = -1.5; gx <= 1.5; gx += 0.4)
      for (let gz = -0.1; gz <= 2.2; gz += 0.38) {
        const x = gx + r.range(-0.05, 0.05),
          z = gz + r.range(-0.05, 0.05) + (Math.round(gx / 0.4) % 2 ? 0.19 : 0);
        if (!onTerrace(x, z) || (Math.abs(x) < 0.5 && z < 0.35)) continue;
        stone(cp.x + x, T2.h - 0.025, cp.z + z, r.range(-0.3, 0.3), r.range(0.42, 0.5), 0.05, r.range(0.38, 0.45), 0.62, 1.16);
      }
    for (let i = 0; i <= 13; i++) {
      const u = (i / 13) * Math.PI;
      stone(cp.x + Math.cos(u) * (T2.rx - 0.05), 0.03, cp.z + T2.cz + Math.sin(u) * (T2.rz - 0.05), -u + Math.PI / 2, 0.42, 0.14, 0.26, 0.45, 1.14);
    }

    // ---- planting in the raised bed, as the painting has it either side of the stone
    const B = (x: number, z: number) => V(cp.x + x, BY, cp.z + z);
    const BLUE = 1;
    hydrangea(B(-2.2, -0.08), 0.62, 0.62, BLUE);
    hydrangea(B(-1.55, -0.4), 0.52, 0.66, BLUE);
    hydrangea(B(-1.0, -0.95), 0.48, 0.72, 0);
    lavender(B(-1.28, -0.62), 0.3);
    lavender(B(-2.7, -0.55), 0.3);
    hydrangea(B(0.95, -0.9), 0.48, 0.72, BLUE);
    lavender(B(1.38, -0.55), 0.3);
    hydrangea(B(1.95, -0.18), 0.6, 0.62, BLUE);
    hydrangea(B(2.55, -0.62), 0.5, 0.6, 0);
    for (const [x, z, R] of [[-2.55, 0.12, 0.26], [-1.95, 0.32, 0.25], [-1.45, 0.42, 0.22], [1.5, 0.42, 0.22], [2.0, 0.3, 0.25], [2.55, 0.08, 0.26]])
      daisyClump(B(x, z), R, WHITE);
    // round the back and sides of the oak, the same border carried on
    const nIn = 18;
    for (let i = 0; i < nIn; i++) {
      const a = -0.25 - (i / (nIn - 1)) * (Math.PI - 0.5) - 0.0;
      const x = Math.cos(a) * SB.ring.rx * 0.78,
        z = Math.sin(a) * SB.ring.rz * 0.72;
      const c = V(T.x + x, BY, T.z + z);
      if (i % 3 === 0) hydrangea(c, 0.55, 0.65, i % 2 ? BLUE : 0);
      else if (i % 3 === 1) lavender(c, 0.3);
      else daisyClump(c, 0.28, i % 2 ? WHITE : PINK);
    }
    // low ground cover over the soil between the roots
    for (let i = 0; i < 30; i++) {
      const a = r.range(0, Math.PI * 2),
        k2 = Math.sqrt(r.next()) * 0.9;
      const x = Math.cos(a) * SB.ring.rx * k2,
        z = Math.sin(a) * SB.ring.rz * k2;
      if (Math.hypot(x, z) < 0.85) continue;
      shrub(V(T.x + x, BY - 0.05, T.z + z), r.range(0.22, 0.32), 0.12);
    }

    // ---- at the wall's foot outside, and the foreground beds
    const G = (x: number, z: number) => V(cp.x + x, 0, cp.z + z);
    for (const [x, z, R, kind] of [
      [-2.35, 0.9, 0.24, 0], [-1.85, 1.2, 0.22, 1], [-2.9, 0.55, 0.22, 2],
      [1.7, 1.15, 0.24, 0], [2.25, 0.95, 0.24, 0], [2.85, 0.45, 0.22, 2],
    ] as const) {
      if (kind === 0) daisyClump(G(x, z), R, WHITE);
      else if (kind === 1) daisyClump(G(x, z), R, PINK);
      else lavender(G(x, z), R);
    }
    // (no flower beds by the path: left out to keep the frame rate up)

    // ---- roses climbing the arch over the bench
    const A = SB.arch;
    const ax = cp.x + A.x,
      az = cp.z + A.z;
    const cr = Math.cos(SB.faceRot),
      sr = Math.sin(SB.faceRot);
    // the arch's own axes: across its opening, and through it
    const acr = (s: number, f: number, y: number) => V(ax + cr * s + sr * f, y, az - sr * s + cr * f);
    // the painting's arch is smothered in roses: leaves all over the frame and the trellis, with
    // clusters of pink blooms everywhere
    for (let i = 0; i < Math.round(520 * k); i++) {
      const t = r.next();
      let s: number, y: number;
      const R0 = A.w / 2,
        legH = A.h - R0;
      // along the two legs, then over the top
      const per = 2 * legH + Math.PI * R0;
      let dd = t * per;
      if (dd < legH) [s, y] = [-R0, dd];
      else if ((dd -= legH) < Math.PI * R0) {
        const u = Math.PI - dd / R0;
        [s, y] = [Math.cos(u) * R0, legH + Math.sin(u) * R0];
      } else [s, y] = [R0, legH - (dd - Math.PI * R0)];
      const f = r.range(-A.d / 2 - 0.08, A.d / 2 + 0.08);
      const c = acr(s * r.range(0.9, 1.12), f, y);
      const n = 4;
      for (let j = 0; j < n; j++) {
        const d = V(r.range(-1, 1), r.range(-0.6, 1), r.range(-1, 1)).normalize();
        plan.shrubs.push(card(c.clone().addScaledVector(d, r.range(0.04, 0.16)), d.clone().add(V(s < 0 ? -0.6 : 0.6, 0.3, 0)), r.range(0.6, 0.9)));
        const g = SHRUB_GREENS[j % SHRUB_GREENS.length];
        plan.shrubCol.push([g[0], g[1], g[2]]);
      }
      if (r.next() < 0.5) {
        const col = r.next() < 0.6 ? lin("#f2a6b4") : lin("#f7c9c4");
        const rc = c.clone().add(V(r.range(-0.08, 0.08), r.range(-0.05, 0.08), r.range(-0.08, 0.08)));
        for (let j = 0; j < 9; j++) {
          const d = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
          plan.florets.push(card(rc.clone().addScaledVector(d, 0.035 + r.range(0, 0.03)), d, r.range(0.06, 0.085)));
          plan.floretCol.push([col[0] * r.range(0.9, 1.05), col[1] * r.range(0.9, 1.05), col[2]]);
        }
      }
    }

    // ---- a ring of flowers round the birdbath
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + r.range(-0.1, 0.1);
      const c = V(birdbath.x + Math.cos(a) * 0.62, 0, birdbath.z + Math.sin(a) * 0.62);
      if (i % 3 === 0) daisyClump(c, 0.22, PINK);
      else if (i % 3 === 1) daisyClump(c, 0.2, WHITE);
    }

    // ---- wildflowers in the meadow out to the fence
    const SMALL_MEADOW: RGB[] = [lin("#ffffff"), lin("#f6d84a"), lin("#b9a2e8"), lin("#f4b8cc")];
    for (let i = 0; i < Math.round(1100 * k); i++) {
      const x = r.range(-14, 14),
        z = cp.z + r.range(-5.2, 8);
      // keep off the raised bed, the terrace and the path
      const dx = (x - T.x) / (SB.ring.rx + 0.3),
        dz = (z - T.z) / (SB.ring.rz + 0.3);
      if (dx * dx + dz * dz < 1 || onTerrace(x - cp.x, z - cp.z)) continue;
      const rel = z - cp.z;
      // the lawn either side of the path is left plain, to keep the frame rate up
      if (rel > 1.9) continue;
      const col = SMALL_MEADOW[Math.floor(r.next() * SMALL_MEADOW.length)];
      const p = V(x, r.range(0.1, 0.26), z);
      if (r.next() < 0.6) {
        plan.daisies.push(card(p, V(r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)), r.range(0.06, 0.09)));
        plan.daisyCol.push(col);
      } else {
        plan.florets.push(card(p, V(r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)), r.range(0.05, 0.08)));
        plan.floretCol.push(col);
      }
    }
    void terraceOutline;
  }

  // ---------------------------------------------------------------- the ring wall round the oak
  // A low dry-stone wall circles the oak's foot, open at the front where the path comes in. The
  // resting place stands inside it, between the roots and the opening, with planting all round.
  const C = V(trunk.x, 0, trunk.z);
  const WR = Math.max(3.2, Math.hypot(cp.x - C.x, cp.z - C.z) + 0.75);
  const front = Math.atan2(cp.z - C.z, cp.x - C.x);
  const angOff = (u: number) => Math.abs(Math.atan2(Math.sin(u - front), Math.cos(u - front)));
  const gap = 0.75 / WR;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  const wallStone = (u: number, base: number, w: number, h: number, d: number, g0: number) => {
    const p = V(C.x + Math.cos(u) * WR * r.range(0.99, 1.01), 0, C.z + Math.sin(u) * WR * r.range(0.99, 1.01));
    e.set(r.range(-0.06, 0.06), -u + Math.PI / 2 + r.range(-0.12, 0.12), r.range(-0.06, 0.06));
    q.setFromEuler(e);
    m.compose(p.setY(base + 0.4 * h), q, V(w, h, d));
    plan.stones.push(m.clone());
    const g = g0 * r.range(0.88, 1.12);
    plan.stoneCol.push([g * r.range(1.0, 1.06), g * r.range(0.97, 1.01), g * r.range(0.86, 0.93)]);
  };
  const courses: [number, number, number, number][] = [
    // base height, stone length, height, depth
    [-0.05, 0.66, 0.28, 0.46],
    [0.15, 0.6, 0.24, 0.42],
    [0.33, 0.72, 0.18, 0.5],
  ];
  courses.forEach(([base, len, h, d], k) => {
    let u = front + gap + r.range(0, 0.1) + k * 0.07;
    const end = front + Math.PI * 2 - gap;
    while (u < end) {
      const w = len * r.range(0.8, 1.2);
      // shade baked into the stones too: the lowest course sits in the shadow of the ones above
      wallStone(u, base, w, h * r.range(0.85, 1.1), d * r.range(0.9, 1.1), [0.19, 0.23, 0.3][k]);
      // stones laid tight, overlapping a little, so no daylight shows between them
      u += (w * 0.6) / WR;
    }
  });
  // planting inside the wall: all the way round except the front, where the stone and gifts are
  const inner = (u: number, k: number) => V(C.x + Math.cos(u) * WR * k, 0, C.z + Math.sin(u) * WR * k);
  const nIn = Math.round((2 * Math.PI * WR) / 0.55);
  for (let i = 0; i < nIn; i++) {
    const u = front + (i / nIn) * Math.PI * 2;
    const off = angOff(u);
    if (off < 0.7) continue;
    const pick = i % 5;
    const c = inner(u + r.range(-0.05, 0.05), r.range(0.8, 0.88));
    if (pick === 0) hydrangea(c, 0.62, 0.8);
    else if (pick === 1) lavender(c, 0.36);
    else if (pick === 2) daisyClump(c, 0.34, i % 2 ? WHITE : PINK);
    else if (pick === 3) hydrangea(c, 0.55, 0.72);
    else salvia(c, 0.34);
    // a second row nearer the roots all round, and low flowers tucked between the roots
    if (off > 0.95) plantMix(inner(u + 0.06, r.range(0.62, 0.7)), i, 0.85);
    if (off > 0.9 && i % 2 === 0) daisyClump(inner(u - 0.05, r.range(0.48, 0.56)), 0.26, i % 4 ? PINK : WHITE);
  }
  // either side of the resting place, low flowers that leave the stone clear
  for (const side of [-1, 1]) {
    const u = front + side * 0.62;
    daisyClump(inner(u, 0.82), 0.3, side < 0 ? WHITE : PINK);
    lavender(inner(u + side * 0.25, 0.84), 0.3);
  }
  // and a few low clumps outside the wall's foot, as in a cottage border
  for (let i = 0; i < 16; i++) {
    const u = front + (i / 16) * Math.PI * 2 + r.range(-0.08, 0.08);
    if (angOff(u) < 0.45) continue;
    const c = V(C.x + Math.cos(u) * (WR + 0.45), 0, C.z + Math.sin(u) * (WR + 0.45));
    if (i % 3 === 0) daisyClump(c, 0.26, i % 2 ? WHITE : PINK);
    else if (i % 3 === 1) lavender(c, 0.28);
  }

  // ---------------------------------------------------------------- beds in the foreground
  // by the visitor, either side of the path: purple salvia, black-eyed susans, pink phlox and
  // soft mounds of ornamental grass, as at the front of a cottage border
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const z = cp.z + 5.0 + (i % 8) * 0.42 + r.range(-0.12, 0.12);
      const x = pathX(z) + side * (path.halfWidth(z) + (i < 8 ? r.range(0.7, 1.5) : r.range(1.5, 2.6)));
      const c = V(x, 0, z);
      const pick = (i + (side > 0 ? 1 : 0)) % 4;
      if (pick === 0) salvia(c, r.range(0.4, 0.52));
      else if (pick === 1) susans(c, r.range(0.4, 0.5));
      else if (pick === 2) daisyClump(c, r.range(0.36, 0.46), side < 0 ? PINK : WHITE);
      else lavender(c, r.range(0.36, 0.46));
    }
    for (let i = 0; i < 4; i++) {
      const z = cp.z + 5.6 + i * 0.7 + r.range(-0.15, 0.15);
      plan.tufts.push([pathX(z) + side * (path.halfWidth(z) + r.range(0.3, 0.6)), z, r.range(0.32, 0.46), r.range(0.42, 0.6), r.range(0, 6)]);
    }
  }

  // ---------------------------------------------------------------- a ring of flowers round the birdbath
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + r.range(-0.1, 0.1);
    const c = V(birdbath.x + Math.cos(a) * 0.62, 0, birdbath.z + Math.sin(a) * 0.62);
    if (i % 3 === 0) daisyClump(c, 0.24, PINK);
    else if (i % 3 === 1) daisyClump(c, 0.22, WHITE);
    else plan.tufts.push([c.x, c.z, r.range(0.12, 0.18), 0.22, r.range(0, 6)]);
  }

  // ---------------------------------------------------------------- the meadow beyond
  // a scatter of wildflowers in the long grass out toward the fence
  const SMALL_MEADOW: RGB[] = [lin("#ffffff"), lin("#f6d84a"), lin("#b9a2e8"), lin("#f4b8cc")];
  for (let i = 0; i < Math.round(900 * k); i++) {
    const a = r.range(0, Math.PI * 2),
      rad = r.range(8.5, 15);
    const x = Math.cos(a) * rad,
      z = Math.sin(a) * rad * 1.1 - 3;
    if (z > 7) continue;
    const col = SMALL_MEADOW[Math.floor(r.next() * SMALL_MEADOW.length)];
    const p = V(x, r.range(0.12, 0.3), z);
    if (r.next() < 0.6) {
      plan.daisies.push(card(p, V(r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)), r.range(0.07, 0.1)));
      plan.daisyCol.push(col);
    } else {
      plan.florets.push(card(p, V(r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)), r.range(0.06, 0.09)));
      plan.floretCol.push(col);
    }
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
  // along the paths: soft mounds of grass where the lawn meets the flags, uneven in size and
  // spacing as if they had seeded themselves, a few spilling over the outer stones
  const mound = (x: number, z: number, side: number) => {
    if (posts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.2) || r.next() < 0.12) return;
    const big = r.next() < 0.3;
    tuft(x, z, big ? r.range(0.22, 0.32) : r.range(0.11, 0.2), r.next() < 0.3 ? 1 + Math.floor(r.next() * 3) : 0);
    if (r.next() < 0.45) tuft(x + side * r.range(0.06, 0.16), z + r.range(-0.12, 0.12), r.range(0.08, 0.15), 0);
  };
  const [bax, baz, bbx, bbz] = path.branch;
  const nearBranch = (x: number, z: number) => {
    const t = Math.max(0, Math.min(1, ((x - bax) * (bbx - bax) + (z - baz) * (bbz - baz)) / ((bbx - bax) ** 2 + (bbz - baz) ** 2)));
    return Math.hypot(x - bax - (bbx - bax) * t, z - baz - (bbz - baz) * t) < 0.55;
  };
  for (const side of [-1, 1]) {
    let z = cp.z + 0.8 + r.range(0, 0.2);
    while (z < cp.z + 8.5) {
      const x = pathX(z) + side * (path.halfWidth(z) + r.range(-0.04, 0.2));
      if (!nearBranch(x, z)) mound(x, z, side);
      z += r.range(0.2, 0.55);
    }
  }
  // and both sides of the side path to the bench
  for (let t = 0.12; t < 0.95; t += r.range(0.08, 0.16)) {
    const x = bax + (bbx - bax) * t,
      z = baz + (bbz - baz) * t;
    const L = Math.hypot(bbx - bax, bbz - baz);
    const nx = -(bbz - baz) / L,
      nz = (bbx - bax) / L;
    for (const side of [-1, 1]) {
      const off = 0.46 - 0.06 * t + r.range(-0.03, 0.12);
      mound(x + nx * off * side, z + nz * off * side, side);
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
  const B = 26;
  for (let b = 0; b < B; b++) {
    const ring = Math.sqrt(r.next());
    const a = r.range(0, Math.PI * 2),
      lean = 0.1 + ring * r.range(0.45, 0.95),
      h = (1 - ring * 0.35) * r.range(0.75, 1),
      w = r.range(0.02, 0.034);
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const sx = -dz * w,
      sz = dx * w;
    const base = pos.length / 3;
    const S = 3;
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
