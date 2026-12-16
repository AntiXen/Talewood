import * as THREE from "three";
import type { Seg } from "./tree";
import { mix, n2, smooth } from "./util";

// The trunk and big limbs of the oak as one continuous surface.
//
// Built from separate cylinders, every place a limb leaves the trunk shows a seam and a step.
// Here each piece is a tapered capsule in a signed distance field, and the pieces are joined
// with a smooth minimum, so wood flows from trunk into limb the way it grows: a broad collar
// at each fork, never a joint. The surface is extracted with surface nets on a sparse grid
// (only blocks the surface passes through are sampled), each vertex is then pulled onto the
// true surface and given the field's gradient as its normal, so shading is smooth.
//
// Every vertex also records which piece it belongs to and where it sits around and along it
// (aBark), which the shader turns into furrowed bark, drawn per pixel.

type Cap = {
  a: THREE.Vector3;
  ba: THREE.Vector3;
  baLen2: number;
  len: number;
  ra: number;
  rb: number;
  blend: number;
  trunk: boolean;
  noFlare: boolean;
  along0: number;
  u: THREE.Vector3;
  v: THREE.Vector3;
  lo: THREE.Vector3;
  hi: THREE.Vector3;
};

/** Which segments belong in the smooth surface; the rest stay as plain cylinders. */
export const inSmoothBark = (s: Seg) => s.depth <= 1 || (s.depth === 2 && s.k === 0);

const REF = new THREE.Vector3(0.31, 0.9, 0.29).normalize();

export function smoothBark(segs: Seg[], cell: number, sunDir: THREE.Vector3, groundY = 0) {
  const caps: Cap[] = [];
  for (const s of segs) {
    if (!inSmoothBark(s)) continue;
    const ba = new THREE.Vector3().subVectors(s.b, s.a);
    const len = ba.length();
    const w = ba.clone().normalize();
    // a frame that changes slowly from piece to piece, so the furrows carry on along a limb
    const u = new THREE.Vector3().crossVectors(Math.abs(w.dot(REF)) > 0.95 ? new THREE.Vector3(1, 0, 0) : REF, w).normalize();
    const v = new THREE.Vector3().crossVectors(w, u);
    const trunk = s.depth < 0;
    const rMax = Math.max(s.ra, s.rb) * (trunk ? 2.3 : 1);
    const blend = s.blend ?? (trunk ? 0.32 : Math.max(0.05, s.ra * 0.62));
    const pad = rMax + blend + cell * 2;
    caps.push({
      a: s.a.clone(),
      ba,
      baLen2: Math.max(1e-6, ba.lengthSq()),
      len,
      ra: s.ra,
      rb: s.rb,
      blend,
      trunk,
      noFlare: !!s.noFlare,
      along0: 0,
      u,
      v,
      lo: new THREE.Vector3(Math.min(s.a.x, s.b.x) - pad, Math.min(s.a.y, s.b.y) - pad, Math.min(s.a.z, s.b.z) - pad),
      hi: new THREE.Vector3(Math.max(s.a.x, s.b.x) + pad, Math.max(s.a.y, s.b.y) + pad, Math.max(s.a.z, s.b.z) + pad),
    });
  }
  // carry the distance along each limb from piece to piece, so the bark pattern does not jump
  for (let i = 0; i < caps.length; i++) {
    const c = caps[i];
    for (let j = i - 1; j >= 0; j--) {
      const p = caps[j];
      const end = p.a.clone().add(p.ba);
      if (end.distanceTo(c.a) < c.ra * 0.6 && p.ba.clone().normalize().dot(c.ba.clone().normalize()) > 0.6) {
        c.along0 = p.along0 + p.len;
        // carry the frame across (parallel transport) so the furrows do not jump at the joint
        const w = c.ba.clone().normalize();
        const u = p.u.clone().addScaledVector(w, -p.u.dot(w));
        if (u.lengthSq() > 1e-6) {
          c.u.copy(u.normalize());
          c.v.crossVectors(w, c.u);
        }
        break;
      }
    }
  }

  // bins of capsules, so each sample only looks at the few pieces nearby
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity),
    hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const c of caps) {
    lo.min(c.lo);
    hi.max(c.hi);
  }
  const BIN = 0.5;
  const bx = Math.ceil((hi.x - lo.x) / BIN) + 1,
    by = Math.ceil((hi.y - lo.y) / BIN) + 1,
    bz = Math.ceil((hi.z - lo.z) / BIN) + 1;
  const bins: number[][] = Array.from({ length: bx * by * bz }, () => []);
  caps.forEach((c, ci) => {
    for (let x = Math.floor((c.lo.x - lo.x) / BIN); x <= Math.floor((c.hi.x - lo.x) / BIN); x++)
      for (let y = Math.floor((c.lo.y - lo.y) / BIN); y <= Math.floor((c.hi.y - lo.y) / BIN); y++)
        for (let z = Math.floor((c.lo.z - lo.z) / BIN); z <= Math.floor((c.hi.z - lo.z) / BIN); z++) bins[x + bx * (y + by * z)].push(ci);
  });
  const near = (x: number, y: number, z: number) => {
    const i = Math.floor((x - lo.x) / BIN),
      j = Math.floor((y - lo.y) / BIN),
      k = Math.floor((z - lo.z) / BIN);
    if (i < 0 || j < 0 || k < 0 || i >= bx || j >= by || k >= bz) return null;
    return bins[i + bx * (j + by * k)];
  };

  // distance to one tapered capsule; the trunk flares into lobed roots at the ground
  let hitT = 0;
  const capDist = (c: Cap, x: number, y: number, z: number) => {
    const px = x - c.a.x,
      py = y - c.a.y,
      pz = z - c.a.z;
    let t = (px * c.ba.x + py * c.ba.y + pz * c.ba.z) / c.baLen2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - c.ba.x * t,
      qy = py - c.ba.y * t,
      qz = pz - c.ba.z * t;
    let r = c.ra + (c.rb - c.ra) * t;
    if (c.trunk && !c.noFlare) {
      const th = Math.atan2(qz, qx);
      // broad buttress roots that spread over the soil, as on a very old oak
      // the roots spread to the sides and back; in front they stay short, clear of the stone
      const front = groundY > 0 ? 1 - 0.75 * Math.max(0, qz / Math.max(1e-4, Math.hypot(qx, qz))) : 1;
      r *= 1 + 1.9 * front * Math.exp(-Math.max(0, y - groundY) * 2.4) * (0.5 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(th * 5 + 1.3), 1.6));
    }
    hitT = t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - r;
  };
  let dom = -1,
    domT = 0;
  const sdf = (x: number, y: number, z: number) => {
    const list = near(x, y, z);
    if (!list || !list.length) return 1;
    let d = 1e9,
      best = 1e9;
    for (const ci of list) {
      const c = caps[ci];
      const di = capDist(c, x, y, z);
      if (di < best) {
        best = di;
        dom = ci;
        domT = hitT;
      }
      // polynomial smooth minimum: a fillet as wide as the blend where two pieces meet
      const k = c.blend;
      const h = Math.max(k - Math.abs(d - di), 0) / k;
      d = Math.min(d, di) - h * h * k * 0.25;
    }
    // keep roots from reaching below the lawn
    return Math.max(d, groundY - y - (groundY > 0 ? 0.04 : 0.3));
  };

  // ---------------------------------------------------------------- sparse surface nets
  const h = cell;
  const O = lo.clone().subScalar(h * 2);
  const NX = Math.ceil((hi.x - O.x) / h) + 2,
    NY = Math.ceil((hi.y - O.y) / h) + 2,
    NZ = Math.ceil((hi.z - O.z) / h) + 2;
  const B = 8;
  const BX = Math.ceil(NX / B),
    BY = Math.ceil(NY / B),
    BZ = Math.ceil(NZ / B);
  const halfDiag = (B * h * Math.sqrt(3)) / 2;
  const blocks: { bi: number; bj: number; bk: number; val: Float32Array }[] = [];
  const S = B + 1;
  for (let bk = 0; bk < BZ; bk++)
    for (let bj = 0; bj < BY; bj++)
      for (let bi = 0; bi < BX; bi++) {
        const cx = O.x + (bi + 0.5) * B * h,
          cy = O.y + (bj + 0.5) * B * h,
          cz = O.z + (bk + 0.5) * B * h;
        if (Math.abs(sdf(cx, cy, cz)) > halfDiag * 1.25 + h * 2) continue;
        const val = new Float32Array(S * S * S);
        for (let k = 0; k < S; k++)
          for (let j = 0; j < S; j++)
            for (let i = 0; i < S; i++) val[i + S * (j + S * k)] = sdf(O.x + (bi * B + i) * h, O.y + (bj * B + j) * h, O.z + (bk * B + k) * h);
        blocks.push({ bi, bj, bk, val });
      }

  const pos: number[] = [];
  const cellVert = new Map<number, number>();
  const key = (I: number, J: number, K: number) => I + NX * (J + NY * K);
  const corners = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ];
  const edges = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  const cv = new Float32Array(8);
  for (const b of blocks) {
    for (let k = 0; k < B; k++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          let inside = 0;
          for (let c = 0; c < 8; c++) {
            const [dx, dy, dz] = corners[c];
            cv[c] = b.val[i + dx + S * (j + dy + S * (k + dz))];
            if (cv[c] < 0) inside++;
          }
          if (inside === 0 || inside === 8) continue;
          let sx = 0,
            sy = 0,
            sz = 0,
            n = 0;
          for (const [e0, e1] of edges) {
            const v0 = cv[e0],
              v1 = cv[e1];
            if (v0 < 0 === v1 < 0) continue;
            const t = v0 / (v0 - v1);
            const c0 = corners[e0],
              c1 = corners[e1];
            sx += c0[0] + (c1[0] - c0[0]) * t;
            sy += c0[1] + (c1[1] - c0[1]) * t;
            sz += c0[2] + (c1[2] - c0[2]) * t;
            n++;
          }
          const I = b.bi * B + i,
            J = b.bj * B + j,
            K = b.bk * B + k;
          cellVert.set(key(I, J, K), pos.length / 3);
          pos.push(O.x + (I + sx / n) * h, O.y + (J + sy / n) * h, O.z + (K + sz / n) * h);
        }
  }

  const idx: number[] = [];
  const quad = (q: (number | undefined)[], axis: number, flip: boolean) => {
    if (q.some((x) => x === undefined)) return;
    const [a, b, c, d] = q as number[];
    // orient so the face looks out of the wood: along +axis when the edge starts inside
    const ax = pos[b * 3] - pos[a * 3],
      ay = pos[b * 3 + 1] - pos[a * 3 + 1],
      az = pos[b * 3 + 2] - pos[a * 3 + 2];
    const bxv = pos[c * 3] - pos[a * 3],
      byv = pos[c * 3 + 1] - pos[a * 3 + 1],
      bzv = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = ay * bzv - az * byv,
      ny = az * bxv - ax * bzv,
      nz = ax * byv - ay * bxv;
    const along = axis === 0 ? nx : axis === 1 ? ny : nz;
    const out = flip ? -along : along;
    if (out >= 0) idx.push(a, b, c, a, c, d);
    else idx.push(a, c, b, a, d, c);
  };
  for (const b of blocks) {
    for (let k = 0; k < B; k++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          const v0 = b.val[i + S * (j + S * k)];
          const I = b.bi * B + i,
            J = b.bj * B + j,
            K = b.bk * B + k;
          const inside = v0 < 0;
          const vx = b.val[i + 1 + S * (j + S * k)];
          if (inside !== vx < 0 && J > 0 && K > 0) quad([cellVert.get(key(I, J - 1, K - 1)), cellVert.get(key(I, J, K - 1)), cellVert.get(key(I, J, K)), cellVert.get(key(I, J - 1, K))], 0, !inside);
          const vy = b.val[i + S * (j + 1 + S * k)];
          if (inside !== vy < 0 && I > 0 && K > 0) quad([cellVert.get(key(I - 1, J, K - 1)), cellVert.get(key(I, J, K - 1)), cellVert.get(key(I, J, K)), cellVert.get(key(I - 1, J, K))], 1, !inside);
          const vz = b.val[i + S * (j + S * (k + 1))];
          if (inside !== vz < 0 && I > 0 && J > 0) quad([cellVert.get(key(I - 1, J - 1, K)), cellVert.get(key(I, J - 1, K)), cellVert.get(key(I, J, K)), cellVert.get(key(I - 1, J, K))], 2, !inside);
        }
  }

  // pull every vertex onto the surface, take the field's gradient as the normal, and work out
  // its place on the bark
  const count = pos.length / 3;
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const bark = new Float32Array(count * 4);
  const e = h * 0.5;
  const g = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let vi = 0; vi < count; vi++) {
    let x = pos[vi * 3],
      y = pos[vi * 3 + 1],
      z = pos[vi * 3 + 2];
    for (let it = 0; it < 2; it++) {
      g.set(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize();
      const d = sdf(x, y, z);
      x -= g.x * d;
      y -= g.y * d;
      z -= g.z * d;
    }
    pos[vi * 3] = x;
    pos[vi * 3 + 1] = y;
    pos[vi * 3 + 2] = z;
    g.set(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize();
    nor[vi * 3] = g.x;
    nor[vi * 3 + 1] = g.y;
    nor[vi * 3 + 2] = g.z;
    sdf(x, y, z);
    const c = caps[dom];
    let th = 0,
      along = 0,
      r = 0.1;
    if (c) {
      q.set(x - c.a.x - c.ba.x * domT, y - c.a.y - c.ba.y * domT, z - c.a.z - c.ba.z * domT);
      th = Math.atan2(q.dot(c.v), q.dot(c.u));
      along = c.along0 + domT * c.len;
      r = c.ra + (c.rb - c.ra) * domT;
    }
    bark.set([Math.cos(th), Math.sin(th), along, r], vi * 4);
    // moss on the shaded, sky-facing side; the bark itself greyer where weather reaches it
    const moss = smooth(0.2, 0.9, g.y * 0.3 + 0.5 - g.dot(sunDir) * 0.5) * smooth(0.35, 0.75, n2(x * 3 + th, y * 3));
    const tone = 0.85 + 0.3 * n2(x * 1.7 + 4, y * 2.3 + z);
    const mAmt = moss * (c && c.trunk ? 0.6 : 0.45) * smooth(-0.2, 0.5, g.y + 0.3);
    col[vi * 3] = mix(0.09 * tone, 0.045, mAmt);
    col[vi * 3 + 1] = mix(0.076 * tone, 0.078, mAmt);
    col[vi * 3 + 2] = mix(0.062 * tone, 0.026, mAmt);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aBark", new THREE.BufferAttribute(bark, 4));
  geo.setIndex(idx);
  return geo;
}
