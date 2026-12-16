import * as THREE from "three";
import { Rng, n2, mix, smooth } from "./util";

// ------------------------------------------------------------------ growth
// A limb is a chain of short pieces that wander, reach for light and, toward the tips, spread
// sideways the way an open-grown oak does. Leaves follow the twigs rather than sitting in balls.

export type Species = "oak" | "broad" | "poplar" | "pine";
export type Seg = { a: THREE.Vector3; b: THREE.Vector3; ra: number; rb: number; depth: number; k?: number; blend?: number; noFlare?: boolean };
export type Leaf = { p: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector3; size: number; hue: number; c?: THREE.Vector3; R?: number };

export class TreeGen {
  segs: Seg[] = [];
  leaves: Leaf[] = [];
  rnd: Rng;
  sp: Species = "oak";
  leafDensity = 60;
  twigSpread = 0.3;
  tipLeaves = 120;
  maxDepth = 5;
  innerFill = 0;
  droop = 0.04;
  innerMinY = 2.6;
  /** calmer limbs: less wander, shorter side branches */
  tidy = false;
  constructor(seed: number) {
    this.rnd = new Rng(seed);
  }
  private r(a: number, b: number) {
    return this.rnd.range(a, b);
  }
  private addLeaf(c: THREE.Vector3, upBias = 0.4) {
    const out = new THREE.Vector3(this.r(-1, 1), this.r(0.1, 1.2), this.r(-1, 1)).normalize();
    const n = out.add(new THREE.Vector3(0, upBias, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(n, new THREE.Vector3(this.r(-1, 1), this.r(-0.3, 0.3), this.r(-1, 1))).normalize();
    this.leaves.push({ p: c, n, u, size: this.r(0.7, 1.35), hue: this.rnd.next() });
  }
  private cluster(c: THREE.Vector3, R: number) {
    for (let i = 0; i < this.tipLeaves; i++) {
      const d = new THREE.Vector3(this.r(-1, 1), this.r(-1, 1), this.r(-1, 1));
      if (d.lengthSq() > 1) {
        i--;
        continue;
      }
      const p = c.clone().add(d.multiply(new THREE.Vector3(R, R * (this.sp === "poplar" ? 1.3 : 0.62), R)));
      this.addLeaf(p);
    }
  }
  grow(p0: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) {
    const pieces = depth === 0 ? 5 : depth < 3 ? 4 : 3;
    const pl = len / pieces;
    const d = dir.clone();
    let p = p0.clone();
    for (let k = 0; k < pieces; k++) {
      const gn = this.sp === "poplar" ? 0.12 : depth === 0 ? 0.14 : this.tidy ? 0.13 : 0.32;
      const up = this.sp === "poplar" ? 0.35 : this.sp === "oak" ? (depth < 2 ? 0.06 : -this.droop * depth) : 0.05;
      d.add(new THREE.Vector3(this.r(-1, 1) * gn, this.r(-0.5, 0.5) * gn + up, this.r(-1, 1) * gn)).normalize();
      if (this.sp === "oak" && depth >= 1) {
        const flat = new THREE.Vector3(d.x, d.y * 0.55, d.z).normalize();
        d.lerp(flat, 0.35).normalize();
      }
      const r0 = rad * (1 - (0.32 * k) / pieces),
        r1 = rad * (1 - (0.32 * (k + 1)) / pieces);
      const q = p.clone().addScaledVector(d, pl);
      this.segs.push({ a: p.clone().addScaledVector(d, -r0 * 0.35), b: q.clone(), ra: r0, rb: r1, depth, k });
      if (depth >= this.maxDepth - 2) {
        const n = Math.floor(pl * this.leafDensity);
        for (let i = 0; i < n; i++) {
          const c = p.clone().lerp(q, this.rnd.next()).add(new THREE.Vector3(this.r(-1, 1), this.r(-0.4, 1), this.r(-1, 1)).multiplyScalar(this.twigSpread));
          this.addLeaf(c);
        }
      } else if (this.innerFill > 0 && depth >= 1 && p.y > this.innerMinY) {
        // epicormic shoots along the big limbs fill the middle of the crown, so it does not
        // read as a ring of leaves with sky showing through the centre
        const n = Math.floor(pl * this.leafDensity * this.innerFill);
        for (let i = 0; i < n; i++) {
          const c = p.clone().lerp(q, this.rnd.next()).add(new THREE.Vector3(this.r(-1, 1), this.r(-0.1, 1.3), this.r(-1, 1)).multiplyScalar(this.twigSpread * 2.2));
          this.addLeaf(c);
        }
      }
      if (depth < this.maxDepth && k > 0) {
        const chance = depth === 1 ? 1 : depth === 2 ? 0.8 : depth === 3 ? 0.55 : 0.3;
        if (depth > 0 && this.rnd.next() < chance) {
          const az = this.r(0, Math.PI * 2);
          const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(Math.cos(az), this.r(-0.3, 0.3), Math.sin(az))).normalize();
          const ang = this.sp === "poplar" ? this.r(0.25, 0.45) : this.r(0.55, 1.05);
          const nd = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(side, Math.sin(ang)).normalize();
          const remain = 1 - k / pieces;
          this.grow(q, nd, len * (this.tidy ? this.r(0.35, 0.5) : this.r(0.45, 0.68)) * (0.55 + 0.45 * remain), r1 * 0.62, depth + 1);
        }
      }
      p = q;
    }
    if (depth >= this.maxDepth || rad < 0.02) {
      this.cluster(p.clone().add(new THREE.Vector3(0, 0.05, 0)), this.r(0.28, 0.42) * (this.sp === "oak" ? 1 : 1.5));
      return;
    }
    const forks = depth === 0 ? 0 : depth >= this.maxDepth - 1 ? 1 : 2;
    for (let s = 0; s < forks; s++) {
      const az = this.r(0, Math.PI * 2);
      const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(Math.cos(az), 0, Math.sin(az))).normalize();
      const nd = d.clone().multiplyScalar(0.8).addScaledVector(side, this.r(0.4, 0.7)).normalize();
      this.grow(p, nd, len * this.r(0.6, 0.75), rad * 0.7 * 0.72, depth + 1);
    }
  }
  oak(base: THREE.Vector3, scale: number) {
    this.sp = "oak";
    const mid = base.clone().add(new THREE.Vector3(0.08, 1.2, 0).multiplyScalar(scale));
    const top = base.clone().add(new THREE.Vector3(0.25, 2.3, 0.1).multiplyScalar(scale));
    this.segs.push({ a: base.clone(), b: mid.clone(), ra: 0.62 * scale, rb: 0.52 * scale, depth: -1 });
    this.segs.push({ a: mid.clone(), b: top.clone(), ra: 0.52 * scale, rb: 0.47 * scale, depth: -1 });
    const limbs = [
      [-1, 0.42, 0.25, 1.9],
      [1, 0.5, -0.15, 2.2],
      [-0.35, 0.85, 0.55, 2],
      [0.5, 0.8, -0.65, 2.1],
      [0.15, 0.9, 0.35, 1.55],
      [-0.75, 0.55, -0.6, 1.75],
      [0.85, 0.6, 0.55, 1.7],
    ];
    limbs.forEach((l, i) => {
      const from = mid.clone().lerp(top, 0.55 + (0.45 * (i % 3)) / 2);
      this.grow(from, new THREE.Vector3(l[0], l[1], l[2]).normalize(), (3.3 * scale * l[3]) / 2.1, 0.33 * scale, 1);
    });
  }
  /**
   * A grand parkland oak: a short, massive bole leaning a little, breaking at head height into a
   * fan of nine limbs. The lowest sweep out almost level over the lawn (one arches toward the
   * resting place, sheltering it), the middle ones climb at an angle, and two leaders build the
   * dome. Wider than it is tall, as old open-grown oaks are.
   */
  grandOak(base: THREE.Vector3, s: number) {
    this.sp = "oak";
    const p1 = base.clone().add(new THREE.Vector3(0.05, 1.1, 0.02).multiplyScalar(s));
    const p2 = base.clone().add(new THREE.Vector3(0.18, 2.15, 0.06).multiplyScalar(s));
    const p3 = base.clone().add(new THREE.Vector3(0.3, 2.85, 0.02).multiplyScalar(s));
    this.segs.push({ a: base.clone(), b: p1.clone(), ra: 0.92 * s, rb: 0.76 * s, depth: -1 });
    this.segs.push({ a: p1.clone(), b: p2.clone(), ra: 0.76 * s, rb: 0.66 * s, depth: -1 });
    this.segs.push({ a: p2.clone(), b: p3.clone(), ra: 0.66 * s, rb: 0.58 * s, depth: -1 });
    // dir x, y, z, length, where on the bole (0 low, 1 top), radius
    const limbs = [
      [-1, 0.16, 0.3, 2.7, 0.25, 0.36],
      [1, 0.2, -0.1, 2.9, 0.4, 0.38],
      [0.15, 0.5, 1, 1.45, 0.55, 0.28],
      [-0.45, 0.2, -1, 2.4, 0.35, 0.32],
      [-0.75, 0.62, -0.45, 2.2, 0.72, 0.33],
      [0.78, 0.6, 0.48, 2.2, 0.78, 0.33],
      [-0.6, 0.66, 0.72, 2.0, 0.85, 0.3],
      [0.62, 0.62, -0.72, 2.1, 0.85, 0.3],
      [0.1, 1, 0.05, 2.0, 1, 0.38],
      [-0.28, 0.92, 0.18, 1.8, 1, 0.3],
    ];
    for (const l of limbs) {
      const t = l[4];
      const from = t < 0.5 ? p1.clone().lerp(p2, t * 2) : p2.clone().lerp(p3, (t - 0.5) * 2);
      this.grow(from, new THREE.Vector3(l[0], l[1], l[2]).normalize(), (3.3 * s * l[3]) / 2.1, l[5] * s, 1);
    }
  }

  /**
   * The storybook oak of the reference painting: a tall straight bole with flared roots, five
   * big limbs fanning up and out from head height in a clean vase, and the crown built as a dome
   * of rounded leaf masses, each a soft clump with its own lit top and shaded underside, so the
   * silhouette reads clearly and sky shows between the masses.
   */
  storybookOak(base: THREE.Vector3, s: number, leafPerM2 = 9) {
    this.sp = "oak";
    this.droop = -0.03;
    this.tidy = true;
    const p1 = base.clone().add(new THREE.Vector3(0.02, 1.4, 0).multiplyScalar(s));
    const p2 = base.clone().add(new THREE.Vector3(0.06, 2.7, 0.02).multiplyScalar(s));
    this.segs.push({ a: base.clone(), b: p1.clone(), ra: 0.86 * s, rb: 0.7 * s, depth: -1 });
    this.segs.push({ a: p1.clone(), b: p2.clone(), ra: 0.7 * s, rb: 0.6 * s, depth: -1 });
    const saveLeaf = this.leafDensity,
      saveTip = this.tipLeaves;
    this.leafDensity = 0;
    this.tipLeaves = 0;
    this.maxDepth = 3;
    // five main limbs spread round the bole like the ribs of a vase, two of them toward the
    // visitor so the crown also arches over the resting place
    const limbs: [number, number, number, number, number][] = [
      // azimuth (deg, 90 = toward the visitor), elevation (deg), length, radius, start height
      [165, 46, 2.7, 0.36, 0.82],
      [15, 44, 2.8, 0.36, 0.86],
      [235, 58, 2.5, 0.32, 0.92],
      [305, 56, 2.5, 0.32, 0.92],
      [95, 52, 2.2, 0.3, 0.97],
      [270, 76, 2.3, 0.32, 1],
    ];
    for (const [az, el, len, rad, at] of limbs) {
      const a = (az * Math.PI) / 180,
        e = (el * Math.PI) / 180;
      const dir = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const from = p1.clone().lerp(p2, at);
      this.grow(from, dir, len * s, rad * s, 1);
    }
    this.leafDensity = saveLeaf;
    this.tipLeaves = saveTip;
    // the leaf masses: one at the end of each outer branch, thinned so they do not crowd
    const ends = this.segs.filter((g) => g.depth >= 2).map((g) => g.b);
    const centres: THREE.Vector3[] = [];
    for (const e of ends.sort(() => this.rnd.next() - 0.5)) if (centres.every((c) => c.distanceTo(e) > 1.25 * s)) centres.push(e.clone());
    // and a few filling the top of the dome
    const top = base.clone().add(new THREE.Vector3(0, 5.8 * s, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const c = top.clone().add(new THREE.Vector3(Math.cos(a) * 1.6 * s, this.r(-0.3, 0.4) * s, Math.sin(a) * 1.6 * s));
      if (centres.every((q) => q.distanceTo(c) > 1.1 * s)) centres.push(c);
    }
    centres.push(top.clone().add(new THREE.Vector3(0, 0.5 * s, 0)));
    for (const c of centres) {
      const R = this.r(1.15, 1.55) * s;
      const n = Math.round(4 * Math.PI * R * R * 0.75 * leafPerM2);
      for (let i = 0; i < n; i++) {
        const d = new THREE.Vector3(this.r(-1, 1), this.r(-0.55, 1), this.r(-1, 1));
        if (d.lengthSq() > 1 || d.lengthSq() < 0.05) {
          i--;
          continue;
        }
        d.normalize();
        // mostly on the outer shell, a few inside so the mass is not hollow
        const k = this.rnd.next() < 0.82 ? this.r(0.8, 1) : this.r(0.35, 0.8);
        const p = c.clone().add(new THREE.Vector3(d.x * R * k, d.y * R * 0.78 * k, d.z * R * k));
        const nrm = d.clone().add(new THREE.Vector3(0, 0.35, 0)).normalize();
        const u = new THREE.Vector3().crossVectors(nrm, new THREE.Vector3(this.r(-1, 1), this.r(-0.3, 0.3), this.r(-1, 1))).normalize();
        this.leaves.push({ p, n: nrm, u, size: this.r(0.8, 1.3), hue: this.rnd.next() });
      }
    }
  }

  /**
   * The oak of the reference painting, limb for limb: the trunk and every branch were traced
   * from the picture (oakTrace.ts) and the crown's leaf masses fill the crown's outline in it
   * (oakCrown.ts), so from the visitor's first view the tree has exactly the painting's shape.
   * `base` is the trunk's foot on the lawn plan, `bedY` the height of the raised bed it grows
   * from, `k` the trace's scale (the tracing was made at 8.6 m to the frame's top).
   */
  tracedOak(
    base: THREE.Vector3,
    bedY: number,
    k: number,
    trace: [number, number, number[]][],
    crown: { clumps: number[]; mask: string; view: { f: number; hy: number; cx: number; eye: number; dist: number; w: number; h: number } },
    leafPerM2 = 14,
  ) {
    this.sp = "oak";
    const P = (x: number, y: number, z: number) => new THREE.Vector3(base.x + x * k, bedY + y * k, base.z + z * k);
    // ---- the trunk, measured row by row off the painting: broad where the roots spread, narrowing
    // to a waist a little below the fork, then swelling again into the crotch where the limbs part.
    // Height above the bed and radius, in metres.
    const W = (h: number) => new THREE.Vector3(base.x, bedY + h, base.z);
    const prof: [number, number][] = [
      [-0.1, 0.86], [0.25, 0.77], [0.5, 0.7], [0.8, 0.63], [1.1, 0.59], [1.5, 0.56], [1.9, 0.54], [2.15, 0.55], [2.4, 0.58], [2.62, 0.64],
    ];
    for (let i = 0; i + 1 < prof.length; i++)
      this.segs.push({ a: W(prof[i][0]), b: W(prof[i + 1][0]), ra: prof[i][1], rb: prof[i + 1][1], depth: -1, blend: 0.12, noFlare: true });
    // the roots: thick buttresses that leave the trunk at knee height and run out over the soil to
    // the sides and back, as far as the painting shows them (1.6 m at the sides); none toward the
    // stone in front
    const roots: [number, number, number][] = [
      // direction in degrees (0 = visitor's right, 90 = toward the visitor), reach, thickness
      [158, 1.6, 0.3], [196, 1.55, 0.27], [238, 1.3, 0.25], [292, 1.3, 0.25], [338, 1.55, 0.27], [22, 1.6, 0.3], [128, 1.05, 0.2], [55, 1.05, 0.2],
    ];
    for (const [deg, reach, th] of roots) {
      const a = (deg * Math.PI) / 180 + this.r(-0.08, 0.08);
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const p0 = W(0.75).addScaledVector(dir, 0.35),
        p1 = W(0.22).addScaledVector(dir, reach * 0.55),
        p2 = W(-0.04).addScaledVector(dir, reach);
      this.segs.push({ a: p0, b: p1, ra: th, rb: th * 0.62, depth: -1, blend: 0.22, noFlare: true });
      this.segs.push({ a: p1, b: p2, ra: th * 0.62, rb: th * 0.25, depth: -1, blend: 0.12, noFlare: true });
    }
    for (const [, , q] of trace) {
      // short spurs off the big limbs are only thin twigs in the painting
      let len = 0;
      for (let i = 0; i + 7 < q.length; i += 4) len += Math.hypot(q[i + 4] - q[i], q[i + 5] - q[i + 1]);
      const spur = len < 1.3;
      for (let i = 0; i + 7 < q.length; i += 4) {
        const ra = spur ? Math.min(q[i + 3] * k, 0.025) : q[i + 3] * k,
          rb = spur ? Math.min(q[i + 7] * k, 0.02) : q[i + 7] * k;
        const a = P(q[i], q[i + 1], q[i + 2]),
          b = P(q[i + 4], q[i + 5], q[i + 6]);
        this.segs.push({ a, b, ra, rb, depth: ra >= 0.085 && i === 0 ? 1 : ra >= 0.032 ? 3 : 4, k: i / 4, blend: ra * 0.5 });
        // the painting's finest twigs were too faint to trace: fork each thin end into a few
        // short twigs, fanned in the picture plane so the outline only gets finer, not wider
        const end = i + 8 >= q.length;
        if (rb < 0.045 && (end || this.rnd.next() < (rb < 0.03 ? 0.7 : 0.45))) {
          const dir = b.clone().sub(a).normalize();
          const n = end ? 4 : this.rnd.next() < 0.4 ? 2 : 1;
          const tw = Math.min(rb, 0.014);
          for (let t = 0; t < n; t++) {
            const ang = end ? (t - 1.5) * 0.38 + this.r(-0.12, 0.12) : (this.rnd.next() < 0.5 ? -1 : 1) * this.r(0.5, 0.9);
            const c = Math.cos(ang),
              s = Math.sin(ang);
            const d = new THREE.Vector3(dir.x * c - dir.y * s, dir.x * s + dir.y * c, dir.z + this.r(-0.3, 0.3)).normalize();
            const L = this.r(0.35, 0.8) * (end ? 1 : 0.75) * k;
            const m = b.clone().addScaledVector(d, L * 0.55);
            const d2 = d.clone().add(new THREE.Vector3(this.r(-0.25, 0.25), this.r(-0.1, 0.25), 0)).normalize();
            const e = m.clone().addScaledVector(d2, L * 0.45);
            this.segs.push({ a: b.clone(), b: m, ra: tw * 0.8, rb: tw * 0.6, depth: 5 });
            this.segs.push({ a: m.clone(), b: e, ra: tw * 0.6, rb: tw * 0.35, depth: 5 });
          }
        }
      }
    }
    // ---- the crown: rounded leaf masses, kept inside the painting's outline
    const V = crown.view;
    const bin = atob(crown.mask);
    const MW = V.w / 4,
      MH = V.h / 4;
    const inside = (p: THREE.Vector3) => {
      const dz = base.z + V.dist - p.z;
      if (dz < 0.5) return true;
      const u = V.cx + (V.f * (p.x - base.x)) / dz,
        v = V.hy - (V.f * (p.y - V.eye)) / dz;
      const i = Math.floor(u / 4),
        j = Math.floor(v / 4);
      // above the frame the painting is cut off: let the crown carry on, rounded
      if (j < 0) return i >= 0 && i < MW;
      if (i < 0 || i >= MW || j >= MH) return false;
      const bit = j * MW + i;
      return ((bin.charCodeAt(bit >> 3) >> (7 - (bit & 7))) & 1) === 1;
    };
    const c = crown.clumps;
    for (let ci = 0; ci + 3 < c.length; ci += 4) {
      const ctr = new THREE.Vector3(base.x + c[ci], c[ci + 1], base.z + c[ci + 2]);
      const R = c[ci + 3];
      const n = Math.round(4 * Math.PI * R * R * 0.75 * leafPerM2);
      for (let i = 0, tries = 0; i < n && tries < n * 4; tries++) {
        const d = new THREE.Vector3(this.r(-1, 1), this.r(-0.5, 1), this.r(-1, 1));
        if (d.lengthSq() > 1 || d.lengthSq() < 0.05) continue;
        d.normalize();
        const s = this.rnd.next() < 0.8 ? this.r(0.78, 1) : this.r(0.3, 0.78);
        const p = ctr.clone().add(new THREE.Vector3(d.x * R * s, d.y * R * 0.8 * s, d.z * R * s));
        if (!inside(p)) continue;
        i++;
        const nrm = d.clone().add(new THREE.Vector3(0, 0.4, 0)).normalize();
        const u = new THREE.Vector3().crossVectors(nrm, new THREE.Vector3(this.r(-1, 1), this.r(-0.3, 0.3), this.r(-1, 1))).normalize();
        this.leaves.push({ p, n: nrm, u, size: this.r(0.8, 1.25), hue: this.rnd.next(), c: ctr, R });
      }
    }
  }

  /**
   * A round-topped tree as a painter draws one far off: a short trunk and a few limbs carrying a
   * crown of soft rounded masses, densely leaved so it reads as one solid, lit form.
   */
  roundTree(base: THREE.Vector3, h: number, crownR: number, leavesPerM2 = 1.6, leafSize = 1) {
    this.sp = "broad";
    const top = base.clone().add(new THREE.Vector3(this.r(-0.1, 0.1) * h, h * 0.42, this.r(-0.1, 0.1) * h));
    this.segs.push({ a: base.clone(), b: top.clone(), ra: h * 0.028, rb: h * 0.02, depth: -1 });
    const cc = base.clone().add(new THREE.Vector3(0, Math.max(h * 0.5, h - crownR * 0.95), 0));
    const lumps = 4 + Math.floor(this.rnd.next() * 3);
    const centres: [THREE.Vector3, number][] = [[cc.clone(), crownR * 0.8]];
    for (let i = 0; i < lumps; i++) {
      const a = (i / lumps) * Math.PI * 2 + this.r(-0.4, 0.4);
      const c = cc.clone().add(new THREE.Vector3(Math.cos(a) * crownR * 0.5, this.r(-0.25, 0.35) * crownR, Math.sin(a) * crownR * 0.5));
      centres.push([c, crownR * this.r(0.5, 0.65)]);
      this.segs.push({ a: top.clone(), b: c.clone(), ra: h * 0.018, rb: h * 0.008, depth: 1 });
    }
    for (const [c, R] of centres) {
      const n = Math.round(4 * Math.PI * R * R * leavesPerM2);
      for (let i = 0; i < n; i++) {
        const d = new THREE.Vector3(this.r(-1, 1), this.r(-1, 1), this.r(-1, 1));
        if (d.lengthSq() > 1 || d.lengthSq() < 0.05) {
          i--;
          continue;
        }
        d.normalize();
        const p = c.clone().addScaledVector(d, R * this.r(0.82, 1));
        // lumps inside another lump are hidden: skip them
        const n2 = d.clone().add(new THREE.Vector3(0, 0.3, 0)).normalize();
        const u = new THREE.Vector3().crossVectors(n2, new THREE.Vector3(this.r(-1, 1), this.r(-0.3, 0.3), this.r(-1, 1))).normalize();
        this.leaves.push({ p, n: n2, u, size: this.r(0.8, 1.2) * leafSize, hue: this.rnd.next() });
      }
    }
  }

  /** An old oak's foot: a short flared base and thick roots spreading over the soil. */
  oakFoot(base: THREE.Vector3, groundY: number) {
    const W = (h: number) => new THREE.Vector3(base.x, groundY + h, base.z);
    // low, so the model's own (thickened) trunk carries on above it with its own bark
    const prof: [number, number][] = [[-0.1, 0.74], [0.25, 0.6], [0.5, 0.5]];
    for (let i = 0; i + 1 < prof.length; i++) this.segs.push({ a: W(prof[i][0]), b: W(prof[i + 1][0]), ra: prof[i][1], rb: prof[i + 1][1], depth: -1, blend: 0.12, noFlare: true });
    const roots: [number, number, number][] = [
      [158, 1.6, 0.3], [196, 1.5, 0.27], [238, 1.3, 0.25], [292, 1.3, 0.25], [338, 1.5, 0.27], [22, 1.6, 0.3], [128, 1.0, 0.2], [55, 1.0, 0.2],
    ];
    for (const [deg, reach, th] of roots) {
      const a = (deg * Math.PI) / 180 + this.r(-0.08, 0.08);
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const p0 = W(0.5).addScaledVector(dir, 0.3),
        p1 = W(0.2).addScaledVector(dir, reach * 0.55),
        p2 = W(-0.04).addScaledVector(dir, reach);
      this.segs.push({ a: p0, b: p1, ra: th, rb: th * 0.62, depth: -1, blend: 0.22, noFlare: true });
      this.segs.push({ a: p1, b: p2, ra: th * 0.62, rb: th * 0.25, depth: -1, blend: 0.12, noFlare: true });
    }
  }

  small(base: THREE.Vector3, h: number, s: Species) {
    this.sp = s;
    if (s === "pine") {
      this.segs.push({ a: base.clone(), b: base.clone().add(new THREE.Vector3(0, h, 0)), ra: (0.1 * h) / 6, rb: 0.02, depth: -1 });
      const tiers = 10;
      for (let t = 0; t < tiers; t++) {
        const y = h * (0.18 + (0.8 * t) / tiers),
          R = h * 0.27 * (1 - t / tiers) + 0.15;
        const n = 10 + Math.floor(R * 14);
        for (let k = 0; k < n; k++) {
          const a = this.r(0, Math.PI * 2),
            rr = R * Math.sqrt(this.rnd.next());
          const p = base.clone().add(new THREE.Vector3(Math.cos(a) * rr, y - rr * 0.35 + this.r(-0.2, 0.2), Math.sin(a) * rr));
          const nn = new THREE.Vector3(Math.cos(a), 0.9, Math.sin(a)).normalize();
          this.leaves.push({ p, n: nn, u: new THREE.Vector3().crossVectors(nn, new THREE.Vector3(0, 1, 0)).normalize(), size: this.r(2.2, 3.2), hue: this.rnd.next() });
        }
      }
      return;
    }
    const trunk = s === "poplar" ? h * 0.18 : h * 0.32;
    const top = base.clone().add(new THREE.Vector3(this.r(-0.1, 0.1), trunk, this.r(-0.1, 0.1)));
    this.segs.push({ a: base.clone(), b: top.clone(), ra: (0.06 * h) / 4, rb: (0.045 * h) / 4, depth: -1 });
    this.maxDepth = 3;
    for (let k = 0; k < 5; k++) {
      const az = (k * Math.PI * 2) / 5 + this.r(-0.4, 0.4);
      const d = s === "poplar" ? new THREE.Vector3(Math.cos(az) * 0.25, 1, Math.sin(az) * 0.25) : new THREE.Vector3(Math.cos(az), 0.9, Math.sin(az));
      this.grow(top, d.normalize(), s === "poplar" ? h * 0.55 : h * 0.38, (0.035 * h) / 4, 1);
    }
  }
}

// ------------------------------------------------------------------ canopy volume
// Leaf area per cubic metre on a coarse grid. Light through the crown follows Beer's law, so the
// outer leaves are bright and the inner ones dim. Used to bake sun visibility and sky occlusion.
export class Canopy {
  lo = new THREE.Vector3(1e9, 1e9, 1e9);
  hi = new THREE.Vector3(-1e9, -1e9, -1e9);
  cell = 0.3;
  nx = 0;
  ny = 0;
  nz = 0;
  d = new Float32Array(0);
  constructor(points: THREE.Vector3[], leafArea: number) {
    for (const p of points) {
      this.lo.min(p);
      this.hi.max(p);
    }
    this.lo.subScalar(0.6);
    this.hi.addScalar(0.6);
    this.nx = Math.floor((this.hi.x - this.lo.x) / this.cell) + 1;
    this.ny = Math.floor((this.hi.y - this.lo.y) / this.cell) + 1;
    this.nz = Math.floor((this.hi.z - this.lo.z) / this.cell) + 1;
    const d = new Float32Array(this.nx * this.ny * this.nz);
    const per = leafArea / this.cell ** 3;
    for (const p of points) {
      const i = Math.floor((p.x - this.lo.x) / this.cell),
        j = Math.floor((p.y - this.lo.y) / this.cell),
        k = Math.floor((p.z - this.lo.z) / this.cell);
      d[i + this.nx * (j + this.ny * k)] += per;
    }
    const e = d.slice();
    const { nx, ny, nz } = this;
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const c = i + nx * (j + ny * k);
          e[c] = 0.4 * d[c] + 0.1 * (d[c - 1] + d[c + 1] + d[c - nx] + d[c + nx] + d[c - nx * ny] + d[c + nx * ny]);
        }
    this.d = e;
  }
  at(x: number, y: number, z: number) {
    const i = Math.floor((x - this.lo.x) / this.cell),
      j = Math.floor((y - this.lo.y) / this.cell),
      k = Math.floor((z - this.lo.z) / this.cell);
    if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return 0;
    return this.d[i + this.nx * (j + this.ny * k)];
  }
  trans(p: THREE.Vector3, dir: THREE.Vector3, maxDist = 14) {
    let tau = 0;
    const step = this.cell * 0.9;
    for (let t = step * 0.5, s = 0; s < 60 && t < maxDist; s++, t += step) {
      const x = p.x + dir.x * t,
        y = p.y + dir.y * t,
        z = p.z + dir.z * t;
      if (y > this.hi.y && dir.y > 0) break;
      tau += this.at(x, y, z) * step;
      if (tau > 6) return 0;
    }
    return Math.exp(-0.5 * tau);
  }
  ao(p: THREE.Vector3) {
    let a = 0;
    for (const d of AO_DIRS) a += this.trans(p, d, 4.5);
    return 0.22 + (0.78 * a) / AO_DIRS.length;
  }
}
const AO_DIRS = [
  [0, 1, 0],
  [1, 0.5, 0],
  [-1, 0.5, 0],
  [0, 0.5, 1],
  [0, 0.5, -1],
  [0.7, -0.3, 0.7],
].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

// ------------------------------------------------------------------ bark geometry
/** All limbs as one mesh. Trunk pieces get buttress roots and deep furrows; colours carry moss. */
export function barkGeometry(segs: Seg[], detail: number, sunDir: THREE.Vector3) {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    bk: number[] = [],
    idx: number[] = [];
  const up = new THREE.Vector3(0, 1, 0),
    xAxis = new THREE.Vector3(1, 0, 0);
  const w = new THREE.Vector3(),
    u = new THREE.Vector3(),
    v = new THREE.Vector3(),
    nr = new THREE.Vector3(),
    p0 = new THREE.Vector3();
  for (const s of segs) {
    w.subVectors(s.b, s.a);
    const L = w.length();
    w.normalize();
    u.crossVectors(Math.abs(w.y) < 0.9 ? up : xAxis, w).normalize();
    v.crossVectors(w, u);
    const around = Math.max(s.depth >= 2 ? 3 : 4, Math.round((s.depth <= 0 ? 24 : s.depth === 1 ? 14 : s.depth <= 3 ? 8 : 5) * detail));
    const along = s.depth <= 0 ? Math.round(12 * detail) + 2 : 1;
    const base = pos.length / 3;
    const furrowFreq = s.depth <= 0 ? 13 : 6;
    for (let j = 0; j <= along; j++) {
      const y = j / along;
      p0.copy(s.a).lerp(s.b, y);
      const r = mix(s.ra, s.rb, y);
      for (let i = 0; i <= around; i++) {
        const th = (i / around) * Math.PI * 2;
        nr.copy(u).multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
        let rr = r;
        if (s.depth < 0) rr *= 1 + 1.15 * Math.exp(-p0.y * 3.2) * (0.72 + 0.28 * Math.cos(th * 5 + 1.3));
        const furrow = Math.abs(Math.sin(th * furrowFreq + 2.5 * n2(p0.y * 1.7, th)));
        const bump = n2(th * 3 + p0.x, p0.y * 4 + p0.z);
        rr *= 1 - 0.08 * (1 - furrow) + 0.05 * (bump - 0.5);
        pos.push(p0.x + nr.x * rr, p0.y + nr.y * rr, p0.z + nr.z * rr);
        const n = nr.clone().addScaledVector(w, (s.ra - s.rb) / Math.max(0.01, L)).normalize();
        nor.push(n.x, n.y, n.z);
        bk.push(Math.cos(th), Math.sin(th), y * L, rr);
        const moss = smooth(0.2, 0.9, n.y * 0.3 + 0.5 - n.dot(sunDir) * 0.5) * smooth(0.35, 0.75, n2(p0.x * 3 + th, p0.y * 3));
        const k = (0.5 + 0.8 * furrow) * (0.8 + 0.4 * bump);
        const mAmt = moss * (s.depth <= 1 ? 0.55 : 0.2);
        // linear colours: grey-brown bark, olive moss
        col.push(mix(0.075 * k, 0.045, mAmt), mix(0.062 * k, 0.075, mAmt), mix(0.05 * k, 0.025, mAmt));
      }
    }
    for (let j = 0; j < along; j++)
      for (let i = 0; i < around; i++) {
        const a = base + j * (around + 1) + i,
          b = a + around + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aBark", new THREE.Float32BufferAttribute(bk, 4));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ leaf shape
/** An oak leaf drawn in code: a midrib, rounded lobes and a short stalk. Used as an alpha mask. */
export function oakLeafTexture(size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "#fff";
  const cx = size / 2;
  g.beginPath();
  const lobes = 5;
  const pts: [number, number][] = [];
  for (const side of [1, -1]) {
    const run: [number, number][] = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80; // base to tip
      const y = size * (0.92 - 0.86 * t);
      const env = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.42;
      const lobe = 0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * lobes));
      run.push([cx + side * size * env * lobe * 0.95, y]);
    }
    if (side < 0) run.reverse();
    pts.push(...run);
  }
  g.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts) g.lineTo(x, y);
  g.closePath();
  g.fill();
  // stalk
  g.fillRect(cx - size * 0.012, size * 0.9, size * 0.024, size * 0.1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function drawOakLeaf(g: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, skin?: CanvasImageSource) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  const pts: [number, number][] = [];
  for (const side of [1, -1]) {
    const run: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const env = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.42;
      const lobe = 0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * 5));
      run.push([side * len * env * lobe * 0.95, -len * t]);
    }
    if (side < 0) run.reverse();
    pts.push(...run);
  }
  g.moveTo(pts[0][0], pts[0][1]);
  for (const [px, py] of pts) g.lineTo(px, py);
  g.closePath();
  if (skin) {
    // fill the lobed outline with a photographed leaf, its midrib along the oak leaf's
    g.save();
    g.clip();
    g.drawImage(skin, -len * 0.48, -len * 1.02, len * 0.96, len * 1.04);
    g.restore();
  } else g.fill();
  g.fillRect(-len * 0.015, 0, len * 0.03, len * 0.12);
  g.restore();
}

/**
 * A spray of oak leaves on one card. Drawing several leaves per card keeps the crown full while
 * the GPU only handles a fraction of the cards, which is what makes the garden run smoothly.
 */
/**
 * The colour detail for oakSprayTexture's card: the same leaves in the same places, each filled
 * with a photographed leaf (veins, blotches, a paler midrib) as light and dark around 0.85.
 */
export function oakSprayColor(leaves = 6, size = 256, seed = 11) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgb(217,217,217)";
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  const img = new Image();
  img.onload = () => {
    const r = new Rng(seed);
    g.strokeStyle = "rgb(120,100,80)";
    g.fillStyle = "rgb(120,100,80)";
    g.lineWidth = size * 0.012;
    g.beginPath();
    g.moveTo(size * 0.5, size * 0.98);
    g.quadraticCurveTo(size * 0.47, size * 0.6, size * 0.52, size * 0.3);
    g.stroke();
    for (let i = 0; i < leaves; i++) {
      const tt = i / Math.max(1, leaves - 1);
      const y = size * (0.92 - 0.6 * tt);
      const side = i % 2 === 0 ? 1 : -1;
      const ang = side * r.range(0.45, 1.05) * (1 - 0.6 * tt);
      const len = size * r.range(0.3, 0.38) * (1 - 0.25 * tt);
      drawOakLeaf(g, size * 0.5 + side * size * 0.02, y, len, ang, img);
    }
    drawOakLeaf(g, size * 0.52, size * 0.34, size * 0.32, r.range(-0.2, 0.2), img);
    t.needsUpdate = true;
  };
  img.src = "/garden3d/tex/leafskin.webp";
  return t;
}

export function oakSprayTexture(leaves = 6, size = 256, seed = 11) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  const r = new Rng(seed);
  // a twig up the middle with leaves fanned off it
  g.lineWidth = size * 0.012;
  g.beginPath();
  g.moveTo(size * 0.5, size * 0.98);
  g.quadraticCurveTo(size * 0.47, size * 0.6, size * 0.52, size * 0.3);
  g.stroke();
  for (let i = 0; i < leaves; i++) {
    const t = i / Math.max(1, leaves - 1);
    const y = size * (0.92 - 0.6 * t);
    const side = i % 2 === 0 ? 1 : -1;
    const ang = side * r.range(0.45, 1.05) * (1 - 0.6 * t);
    const len = size * r.range(0.3, 0.38) * (1 - 0.25 * t);
    drawOakLeaf(g, size * 0.5 + side * size * 0.02, y, len, ang);
  }
  drawOakLeaf(g, size * 0.52, size * 0.34, size * 0.32, r.range(-0.2, 0.2));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/** A flat card for a leaf spray, base at -0.5 and tip at 0.5. Two triangles. */
export function sprayCardGeometry() {
  const g = new THREE.PlaneGeometry(1, 1);
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  // bend the normals outward a little so a spray shades like a rounded clump, not a flat sheet
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, p.getX(i) * 0.5, p.getY(i) * 0.3, 1);
  return g;
}

/** A spray of small oval leaves, for the garden shrubs (box, privet, hydrangea foliage). */
export function shrubSprayTexture(size = 128, seed = 3) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  const r = new Rng(seed);
  g.lineWidth = size * 0.02;
  g.beginPath();
  g.moveTo(size * 0.5, size);
  g.lineTo(size * 0.5, size * 0.15);
  g.stroke();
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const y = size * (0.92 - 0.78 * t);
    const side = i % 2 ? 1 : -1;
    g.save();
    g.translate(size * 0.5, y);
    g.rotate(side * r.range(0.6, 1.1));
    g.beginPath();
    g.ellipse(0, -size * 0.13, size * 0.065, size * 0.14, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * Flower faces for the beds, drawn twice: an alpha mask and a colour map. "floret" is the four
 * petalled flower of hydrangea heads and salvia spikes, "daisy" a ring of ray petals round a
 * yellow eye (white for daisies, tinted pink for cosmos).
 */
export function blossomTextures(kind: "floret" | "daisy", size = 128) {
  const draw = (g: CanvasRenderingContext2D, mask: boolean) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, size, size);
    const C = size / 2;
    if (kind === "floret") {
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(C, C);
        g.rotate((i * Math.PI) / 2 + 0.3);
        const gr = g.createRadialGradient(0, -size * 0.2, 0, 0, -size * 0.2, size * 0.26);
        gr.addColorStop(0, mask ? "#fff" : "#ffffff");
        gr.addColorStop(1, mask ? "#fff" : "#c9c4d6");
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(0, -size * 0.21, size * 0.17, size * 0.23, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.fillStyle = mask ? "#fff" : "#efe6c8";
      g.beginPath();
      g.arc(C, C, size * 0.06, 0, Math.PI * 2);
      g.fill();
    } else {
      for (let i = 0; i < 16; i++) {
        g.save();
        g.translate(C, C);
        g.rotate((i / 16) * Math.PI * 2);
        g.fillStyle = mask ? "#fff" : i % 2 ? "#ffffff" : "#ece8e2";
        g.beginPath();
        g.ellipse(0, -size * 0.27, size * 0.055, size * 0.2, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.fillStyle = mask ? "#fff" : "#e8a820";
      g.beginPath();
      g.arc(C, C, size * 0.12, 0, Math.PI * 2);
      g.fill();
      if (!mask) {
        g.fillStyle = "rgba(120,60,0,0.35)";
        g.beginPath();
        g.arc(C + size * 0.02, C + size * 0.02, size * 0.09, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
  const mk = (mask: boolean) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d")!, mask);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = mask ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  return { alpha: mk(true), color: mk(false) };
}

/** A soft round needle spray for pines, and the generic broad leaf. */
export function sprayTexture(size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "#fff";
  g.lineWidth = size * 0.03;
  const r = new Rng(7);
  for (let i = 0; i < 60; i++) {
    const a = r.range(-1.2, 1.2) - Math.PI / 2,
      l = r.range(0.2, 0.46) * size;
    g.beginPath();
    g.moveTo(size / 2, size * 0.9);
    g.lineTo(size / 2 + Math.cos(a) * l, size * 0.9 + Math.sin(a) * l * 1.6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A leaf card folded along its midrib: two quads meeting at a slight angle. */
export function leafCardGeometry() {
  const g = new THREE.BufferGeometry();
  // x across the leaf, y along it (base at -0.5, tip at 0.5), slight fold in z
  const fold = 0.12;
  const pos = [0, -0.5, 0, -0.5, -0.5, fold, -0.5, 0.5, fold, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, 0, 0.5, 0.5, fold, 0.5, -0.5, fold];
  const uv = [0.5, 0, 0, 0, 0, 1, 0.5, 1, 0.5, 0, 0.5, 1, 1, 1, 1, 0];
  const nrm = [0, 0, 1, -0.2, 0, 1, -0.2, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0.2, 0, 1, 0.2, 0, 1];
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return g;
}
