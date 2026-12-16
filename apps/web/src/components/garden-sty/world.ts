// @ts-nocheck -- generated scenery: plain geometry recipes ported from the stylized test page
// Builds the whole low-poly memorial garden into `parts` (merged later into one mesh) and adds
// the few things that need their own material (glows, water, clouds) straight to the scene.
import * as THREE from "three";

export type WorldHandles = {
  glow: THREE.MeshBasicMaterial;
  win: THREE.MeshBasicMaterial;
  cloud: THREE.MeshBasicMaterial;
  lamps: THREE.PointLight[];
  pool: (r: number) => THREE.Mesh;
  water: THREE.Texture | null;
  fall: THREE.MeshBasicMaterial;
  ground?: THREE.MeshStandardMaterial;
};

export const TRUNK = new THREE.Vector3(0, 0, -3.6);
export const CP = new THREE.Vector3(0, 0, -1.72);
export const BED = 0.62;

export function buildWorld(scene: THREE.Scene, H: WorldHandles): THREE.BufferGeometry[] {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const R = (a, b) => a + (b - a) * rnd();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const col = (h) => new THREE.Color(h);
  // every part carries its own colour in its vertices, so one material draws the whole garden
  function paint(g, c, jitter = 0.06, topLight = 0) {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    const cc = new THREE.Color(c);
    const p = g.attributes.position, e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      let k = 1 + (rnd() - 0.5) * 2 * jitter;
      if (topLight) {
        e1.set(p.getX(i + 1) - p.getX(i), p.getY(i + 1) - p.getY(i), p.getZ(i + 1) - p.getZ(i));
        e2.set(p.getX(i + 2) - p.getX(i), p.getY(i + 2) - p.getY(i), p.getZ(i + 2) - p.getZ(i));
        nn.crossVectors(e1, e2).normalize();
        k *= 1 + topLight * (Math.max(nn.y, -0.25) * 0.6 + nn.x * 0.25);
      }
      for (let j = 0; j < 3; j++) { a[(i + j) * 3] = cc.r * k; a[(i + j) * 3 + 1] = cc.g * k; a[(i + j) * 3 + 2] = cc.b * k; }
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    g.deleteAttribute("uv");
    return g;
  }
  function wobble(g, amt) {
    const p = g.attributes.position;
    const key = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    const off = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = key(p.getX(i), p.getY(i), p.getZ(i));
      if (!off.has(k)) off.set(k, [R(-amt, amt), R(-amt, amt), R(-amt, amt)]);
      const o = off.get(k);
      p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
    }
    return g;
  }
  const place = (g, x, y, z, ry = 0, rx = 0, rz = 0, s = [1, 1, 1]) => {
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(...s));
    return g.applyMatrix4(m);
  };
  const parts = [];
  const add = (g) => parts.push(g.index ? g.toNonIndexed() : g);

  // ---------------------------------------------------------------- ground: gently rolling, faceted
  {
    const g = new THREE.PlaneGeometry(260, 260, 130, 130);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const d = Math.hypot(x, z + 3);
      let y = 0;
      if (d > 14) y = (Math.sin(x * 0.07) * 1.6 + Math.sin(z * 0.05 + 1) * 1.4 + Math.sin((x + z) * 0.11) * 0.6) * Math.min(1, (d - 14) / 25);
      const dc = Math.hypot(x - 26, z + 60); if (dc < 22) y *= Math.max(0, (dc - 10) / 12); p.setY(i, y + R(-0.03, 0.03));
    }
    const ng = g.toNonIndexed();
    const pp = ng.attributes.position, c = new Float32Array(pp.count * 3);
    for (let i = 0; i < pp.count; i += 3) {
      const x = pp.getX(i), z = pp.getZ(i);
      const t = 0.5 + 0.5 * Math.sin(x * 0.5 + Math.sin(z * 0.4) * 2);
      const base = new THREE.Color().lerpColors(col("#7aa83f"), col("#9cbf4f"), t * 0.6 + rnd() * 0.4);
      for (let j = 0; j < 3; j++) { c[(i + j) * 3] = base.r; c[(i + j) * 3 + 1] = base.g; c[(i + j) * 3 + 2] = base.b; }
    }
    ng.setAttribute("color", new THREE.BufferAttribute(c, 3));
    ng.deleteAttribute("uv");
    const m = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
    m.receiveShadow = true;
    scene.add(m);
    H.ground = m.material;
  }

  // ---------------------------------------------------------------- the oak
  {
    // trunk: an eight-sided column, broad at the foot, a waist, flaring into the crotch
    const prof = [[0, 1.3], [0.3, 1.05], [0.7, 0.86], [1.4, 0.76], [2.4, 0.72], [3.3, 0.8], [3.85, 0.98]];
    const pts = prof.map(([y, r]) => new THREE.Vector2(r, y));
    const tg = wobble(new THREE.LatheGeometry(pts, 9), 0.05);
    place(tg, TRUNK.x, BED - 0.05, TRUNK.z);
    add(paint(tg, "#7a5a3c", 0.12));
    // roots: thick tapering buttresses from knee height down into the soil
    const rootLimb = (a, b, r0, r1) => {
      const d = b.clone().sub(a), L = d.length();
      const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1);
      g.translate(0, L / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
      g.translate(a.x, a.y, a.z);
      add(paint(wobble(g, 0.02), "#6f5135", 0.1));
    };
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      if (Math.sin(a) > 0.8) continue;
      const dir = V(Math.cos(a), 0, Math.sin(a));
      const L = R(1.2, 1.7);
      rootLimb(V(TRUNK.x, BED + 0.7, TRUNK.z).addScaledVector(dir, 0.4), V(TRUNK.x, BED - 0.02, TRUNK.z).addScaledVector(dir, L * 1.2), 0.44, 0.09);
    }
    // limbs: five big ones fanning up and out, each forking once
    const crown = [];
    const limb = (a, b, r0, r1) => {
      const d = b.clone().sub(a), L = d.length();
      const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1);
      g.translate(0, L / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
      g.translate(a.x, a.y, a.z);
      add(paint(g, "#74563a", 0.1));
    };
    const top = V(TRUNK.x, BED + 3.9, TRUNK.z);
    const limbs = [[-3.6, 1.9, 0.3], [-1.8, 3.0, -0.9], [0.2, 3.5, 0.4], [2.0, 2.9, -0.7], [3.7, 1.8, 0.2], [0.5, 2.5, -2.3], [-0.6, 2.3, 1.9], [-2.6, 2.6, 1.3], [2.5, 2.4, 1.4]];
    for (const [dx, dy, dz] of limbs) {
      const e = top.clone().add(V(dx, dy, dz));
      limb(top, e, 0.42, 0.17);
      crown.push(e);
      for (let k = 0; k < 2; k++) {
        const f = e.clone().add(V(dx * 0.35 + R(-1.0, 1.0), R(0.7, 1.5), dz * 0.35 + R(-1.0, 1.0)));
        limb(e, f, 0.17, 0.06);
        crown.push(f);
      }
    }
    // crown: rounded leaf masses, faceted, lighter where the sun is
    const leafCols = ["#6c9e34", "#7fb03f", "#96c24e", "#5f8f2e"];
    for (const c of crown) {
      for (let k = 0; k < 3; k++) {
        const r = R(1.15, 1.6);
        const g = wobble(new THREE.IcosahedronGeometry(r, 1), r * 0.1);
        place(g, c.x + R(-0.6, 0.6), c.y + R(-0.2, 0.6), c.z + R(-0.6, 0.6), R(0, 6), 0, 0, [1, R(0.75, 0.9), 1]);
        add(paint(g, leafCols[Math.floor(rnd() * leafCols.length)], 0.1, 0.45));
      }
    }
  }

  // ---------------------------------------------------------------- the raised bed and its ring wall
  {
    const rx = 3.1, rz = 2.05;
    // soil
    const sg = new THREE.CylinderGeometry(1, 1, BED, 24, 1);
    place(sg, TRUNK.x, BED / 2, TRUNK.z, 0, 0, 0, [rx - 0.1, 1, rz - 0.1]);
    add(paint(sg, "#4a3a28", 0.08));
    // blocks in courses round the oval, leaving the front open for the terrace
    const courses = 4, bh = BED / courses + 0.02;
    for (let c = 0; c < courses; c++) {
      const n = 34;
      for (let i = 0; i < n; i++) {
        const u = ((i + (c % 2) * 0.5) / n) * Math.PI * 2;
        const x = Math.cos(u) * rx, z = Math.sin(u) * rz;
        if (z > 1.5 && Math.abs(x) < 0.42) continue;
        const g = new THREE.BoxGeometry(R(0.5, 0.62), bh * R(0.85, 1.0), 0.32, 1, 1, 1);
        wobble(g, 0.02);
        place(g, TRUNK.x + x, c * (BED / courses) + bh / 2, TRUNK.z + z, -Math.atan2(rz * Math.cos(u), -rx * Math.sin(u)));
        add(paint(g, ["#cbbfa6", "#bfb398", "#d6cbb2", "#b8ac92"][Math.floor(rnd() * 4)], 0.05));
      }
    }
    // hydrangeas, lavender and little white flowers along the front inside the wall
    for (let i = 0; i < 16; i++) {
      const u = Math.PI * (0.1 + (i / 15) * 0.8) + Math.PI;
      const x = Math.cos(u) * (rx - 0.6), z = -Math.sin(u) * (rz - 0.5);
      if (Math.abs(x) < 0.7) continue;
      const c = V(TRUNK.x + x, BED, TRUNK.z + z);
      const leaves = wobble(new THREE.IcosahedronGeometry(0.42, 1), 0.04);
      place(leaves, c.x, c.y + 0.25, c.z, 0, 0, 0, [1, 0.7, 1]);
      add(paint(leaves, "#3f6b2a", 0.1));
      for (let k = 0; k < 6; k++) {
        const b = new THREE.IcosahedronGeometry(R(0.11, 0.15), 0);
        place(b, c.x + R(-0.32, 0.32), c.y + R(0.38, 0.55), c.z + R(-0.32, 0.32));
        add(paint(b, i % 4 === 0 ? "#b99ad8" : ["#6f8fe0", "#8aa6ec", "#7d7fd6"][k % 3], 0.08));
      }
    }
  }

  // ---------------------------------------------------------------- terrace, stone, lanterns, candles
  {
    // terrace: a low half disc of flags in front of the stone
    const tg = new THREE.CylinderGeometry(1.4, 1.45, 0.12, 20, 1, false, -Math.PI / 2, Math.PI);
    place(tg, CP.x, 0.06, CP.z + 0.1);
    add(paint(tg, "#c9b89a", 0.06));
    for (let i = 0; i < 26; i++) {
      const a = R(-Math.PI / 2, Math.PI / 2), d = Math.sqrt(rnd()) * 1.25;
      const g = new THREE.CylinderGeometry(R(0.16, 0.22), R(0.18, 0.24), 0.03, 6);
      place(g, CP.x + Math.sin(a) * d, 0.13, CP.z + 0.1 + Math.cos(a) * d, R(0, 3));
      add(paint(g, ["#d8c8a8", "#cbb791", "#e0d2b6"][i % 3], 0.05));
    }
    // the headstone: a slab with a round top
    const s = new THREE.Shape();
    s.moveTo(-0.36, 0); s.lineTo(0.36, 0); s.lineTo(0.36, 0.62); s.absarc(0, 0.62, 0.36, 0, Math.PI, false); s.lineTo(-0.36, 0);
    const hg = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 10 });
    place(hg, CP.x, 0.1, CP.z - 0.08);
    add(paint(hg, "#d9d6cf", 0.03));
    // lanterns: brass frames round a glowing box
    const lit = [];
    for (const [x, z] of [[-1.04, 1.51], [-0.7, 0.72], [0.68, 0.72], [1.1, 1.51]]) {
      const c = V(CP.x + x, 0.12, CP.z + z);
      for (const [w, h, y] of [[0.24, 0.04, 0.02], [0.2, 0.03, 0.34], [0.26, 0.05, 0.38]]) {
        const g = new THREE.BoxGeometry(w, h, w); place(g, c.x, c.y + y, c.z); add(paint(g, "#8a6a35", 0.05));
      }
      const roof = new THREE.ConeGeometry(0.17, 0.12, 4); place(roof, c.x, c.y + 0.47, c.z, Math.PI / 4); add(paint(roof, "#7a5c2c", 0.05));
      lit.push(c);
    }
    for (const [x, z, h] of [[-0.43, 0.67, 0.22], [-0.25, 0.92, 0.12], [0.23, 0.82, 0.12], [0.44, 0.62, 0.22]]) lit.push(V(CP.x + x, 0.12, CP.z + z, h));
    const glow = H.glow;
    lit.forEach((c, i) => {
      const big = i < 4;
      const g = big ? new THREE.BoxGeometry(0.1, 0.2, 0.1) : new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8);
      const m = new THREE.Mesh(g, glow);
      m.position.set(c.x, c.y + (big ? 0.18 : 0.07), c.z);
      scene.add(m);

    });
    // one light for the whole terrace instead of one per lantern: every light costs every pixel
  { const pool = H.pool(1.9); pool.position.set(CP.x, 0.15, CP.z + 1.05); pool.scale.set(1.15, 0.8, 1); scene.add(pool);
    // one real light on the stone, switched on only after dark
    const l = new THREE.PointLight(0xffb060, 1.2, 3.4, 2); l.position.set(CP.x, 0.6, CP.z + 1.0); scene.add(l); H.lamps.push(l); }
  // the path: irregular flags out toward the visitor
    for (let z = CP.z + 1.8; z < 6; z += 0.5) {
      const rel = z - CP.z, cx = CP.x + 0.12 - 1.7 * Math.max(0, Math.min(1, (rel - 3.9) / 3.6)) ** 2;
      for (let k = -1; k <= 1; k++) {
        if (rnd() < 0.15) continue;
        const g = new THREE.CylinderGeometry(R(0.2, 0.28), R(0.22, 0.3), 0.06, R(5, 7) | 0);
        place(g, cx + k * 0.42 + R(-0.06, 0.06), 0.02, z + R(-0.08, 0.08), R(0, 3));
        add(paint(g, ["#d2b48a", "#c9a77c", "#dcc29a"][Math.floor(rnd() * 3)], 0.05));
      }
    }
  }

  // ---------------------------------------------------------------- fence and the trees beyond
  {
    for (let x = -16; x <= 16; x += 2) {
      const p = new THREE.BoxGeometry(0.14, 1.0, 0.14); place(p, x, 0.5, -7.9); add(paint(p, "#8a6646", 0.08));
      if (x < 16) for (const y of [0.4, 0.75]) { const r = new THREE.BoxGeometry(2.05, 0.08, 0.06); place(r, x + 1, y, -7.9, 0, 0, R(-0.02, 0.02)); add(paint(r, "#7d5c3e", 0.08)); }
    }
    // round-topped trees far off, and two blossom trees at the sides
    const tree = (x, z, h, cols, rr = 0.42) => {
      const t = new THREE.CylinderGeometry(h * 0.03, h * 0.045, h * 0.45, 6); place(t, x, h * 0.22, z); add(paint(t, "#6b4f35", 0.1));
      for (let k = 0; k < 5; k++) {
        const r = h * rr * R(0.45, 0.65);
        const g = wobble(new THREE.IcosahedronGeometry(r, 1), r * 0.08);
        place(g, x + R(-h * 0.2, h * 0.2), h * R(0.55, 0.8), z + R(-h * 0.2, h * 0.2));
        add(paint(g, cols[k % cols.length], 0.1));
      }
    };
    // pines and the drooping, feathery jhau (casuarina): tiers of cones
    const pine = (x, z, h, cols, jhau = false) => {
      const t = new THREE.CylinderGeometry(h * 0.02, h * 0.035, h * 0.35, 5); place(t, x, h * 0.17, z); add(paint(t, "#5e432c", 0.1));
      const tiers = jhau ? 6 : 4;
      for (let k = 0; k < tiers; k++) {
        const f = k / tiers;
        const r = h * (jhau ? 0.2 : 0.28) * (1 - f * 0.75);
        const hh = h * (jhau ? 0.22 : 0.3);
        const g = wobble(new THREE.ConeGeometry(r, hh, jhau ? 9 : 7, 1), r * 0.06);
        place(g, x, h * (0.25 + f * 0.62) + hh / 2, z, R(0, 3));
        add(paint(g, cols[k % cols.length], 0.1, 0.35));
      }
    };
    const PINE = ["#2f5f3d", "#386b44", "#2a5537"], JHAU = ["#5b8a5a", "#678f60", "#4f7c52"], OAKS = ["#4f7a36", "#5d8a3c", "#46703a", "#6a9442"];
    const clear = (x, z) => Math.hypot(x + 7.5, z + 16) < 8 || (x > 15 && x < 38 && z < -45) || Math.hypot(x - 26, z + 62) < 14;
    // a forest all round behind the fence: close rows first, thicker further back
    for (let i = 0; i < 320; i++) {
      const a = R(-Math.PI * 1.05, 0.05), d = R(22, 100);
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 6;
      if (z > -9 || clear(x, z)) continue;
      // keep the near middle open so the oak stands against the meadow and the hills
      if (Math.abs(x) < 18 && z > -38) continue;
      // and a lane of open meadow toward the waterfall
      if (x > 6 && x < 34 && z < -20 && Math.abs(z + 2.2 * x - 0) < 999 && Math.abs((z + 6) / (x + 0.001) + 2.2) < 0.9) continue;
      const k = rnd();
      if (k < 0.35) pine(x, z, R(9, 15), PINE);
      else if (k < 0.55) pine(x, z, R(8, 13), JHAU, true);
      else tree(x, z, R(7, 12), OAKS);
    }
    // a few jhau and pines close behind the fence at the sides
    for (const [x, z, h, j] of [[-14.5, -12.5, 9, 1], [-19.5, -11.5, 8, 0], [10, -10, 8.5, 1], [15.5, -9.5, 10, 0], [-17, -9, 10, 0], [18, -12, 9, 1]]) pine(x, z, h, j ? JHAU : PINE, !!j);
    tree(-11.4, -11.0, 6.2, ["#f2dfe3", "#ead0d8", "#faeeee"], 0.44);
    tree(12.8, -11.3, 6.4, ["#f7b6a8", "#f3a69c", "#fbc8b8"], 0.5);
  }

  // ---------------------------------------------------------------- cherry trees: dark trunks, broad pink crowns, petals on the grass
  {
    const SAKURA = ["#ffc6cc", "#f9b0bb", "#ffdade", "#f5a0b0"];
    const cherry = (x, z, h) => {
      const base = V(x, 0, z), fork = V(x + R(-0.2, 0.2), h * 0.38, z + R(-0.2, 0.2));
      const trunk = (a, b, r0, r1) => {
        const d = b.clone().sub(a), L = d.length();
        const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1);
        g.translate(0, L / 2, 0);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
        g.translate(a.x, a.y, a.z);
        add(paint(g, "#4a3328", 0.1));
      };
      trunk(base, fork, h * 0.05, h * 0.035);
      const tips = [];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + R(-0.4, 0.4);
        const e = fork.clone().add(V(Math.cos(a) * h * R(0.22, 0.32), h * R(0.18, 0.3), Math.sin(a) * h * R(0.22, 0.32)));
        trunk(fork, e, h * 0.03, h * 0.012);
        tips.push(e);
      }
      tips.push(fork.clone().add(V(0, h * 0.4, 0)));
      for (const t of tips) for (let k = 0; k < 2; k++) {
        const r = h * R(0.15, 0.21);
        const g = wobble(new THREE.IcosahedronGeometry(r, 1), r * 0.1);
        place(g, t.x + R(-0.3, 0.3), t.y + R(-0.1, 0.35), t.z + R(-0.3, 0.3), R(0, 6), 0, 0, [1.15, 0.72, 1.15]);
        add(paint(g, SAKURA[Math.floor(rnd() * SAKURA.length)], 0.08, 0.35));
      }
      // fallen petals
      for (let k = 0; k < 26; k++) {
        const a = R(0, 6.3), d = Math.sqrt(rnd()) * h * 0.45;
        const g = new THREE.CircleGeometry(R(0.05, 0.09), 4);
        place(g, x + Math.cos(a) * d, 0.035, z + Math.sin(a) * d, R(0, 3), -Math.PI / 2);
        add(paint(g, SAKURA[k % 4], 0.05));
      }
    };
    for (const [x, z, h] of [[-9.2, -6.9, 4.3], [9.0, -6.6, 4.1], [-21, -14, 6.5], [21, -16, 6.2], [-6.5, -27, 6], [8.5, -28, 6.4], [-13, 3, 5.4], [12.5, 2.5, 5]]) cherry(x, z, h);
  }

  // ---------------------------------------------------------------- flowers along both sides of the path
  {
    const HEADS = [["#fffaf0", "#f2b93b"], ["#f6a8c0", "#f7e08a"], ["#f5c02c", "#6b3f1d"], ["#7fa9e6", "#f4e08a"], ["#e2607f", "#9a2f4e"], ["#f08a3d", "#c4552d"]];
    for (let z = CP.z + 2.0; z < 6.4; z += 0.55) {
      const rel = z - CP.z, cx = CP.x + 0.12 - 1.7 * Math.max(0, Math.min(1, (rel - 3.9) / 3.6)) ** 2;
      for (const side of [-1, 1]) {
        const x0 = cx + side * R(0.95, 1.25), z0 = z + R(-0.15, 0.15);
        const l = wobble(new THREE.IcosahedronGeometry(0.2, 0), 0.03);
        place(l, x0, 0.07, z0, R(0, 3), 0, 0, [1.4, 0.55, 1.2]);
        add(paint(l, ["#4f8a2e", "#5a9634", "#467f2a"][Math.floor(rnd() * 3)], 0.1));
        const [pc, cc] = HEADS[Math.floor(rnd() * HEADS.length)];
        for (let k = 0; k < 5; k++) {
          const fx = x0 + R(-0.22, 0.22), fz = z0 + R(-0.18, 0.18), fh = R(0.16, 0.34);
          const st = new THREE.CylinderGeometry(0.008, 0.01, fh, 3); place(st, fx, fh / 2, fz); add(paint(st, "#4f7e2c", 0.05));
          const petals = new THREE.CylinderGeometry(R(0.045, 0.065), 0.02, 0.025, 6); place(petals, fx, fh, fz); add(paint(petals, pc, 0.06));
          const c = new THREE.IcosahedronGeometry(0.018, 0); place(c, fx, fh + 0.018, fz); add(paint(c, cc, 0.04));
        }
      }
    }
  }

  // ---------------------------------------------------------------- the bed: taller flowers behind the hydrangeas
  {
    const rx = 3.1, rz = 2.05;
    for (let i = 0; i < 30; i++) {
      const u = (i / 30) * Math.PI * 2 + R(-0.08, 0.08);
      const x = TRUNK.x + Math.cos(u) * (rx - R(0.95, 1.25)), z = TRUNK.z + Math.sin(u) * (rz - R(0.7, 0.85));
      if (Math.hypot(x - TRUNK.x, (z - TRUNK.z) * 1.2) < 1.65) continue;
      const kind = i % 3;
      if (kind === 0) {
        // foxglove: a tall spike of bells
        const h = R(0.75, 1.0), c = ["#d77fb8", "#b993e0", "#f2c4d8"][Math.floor(rnd() * 3)];
        const st = new THREE.CylinderGeometry(0.015, 0.02, h, 4); place(st, x, BED + h / 2, z); add(paint(st, "#4f7e2c", 0.05));
        for (let k = 0; k < 7; k++) { const b = new THREE.ConeGeometry(0.05 - k * 0.004, 0.09, 5); place(b, x + R(-0.03, 0.03), BED + h * (0.45 + k * 0.075), z + R(-0.03, 0.03), 0, Math.PI); add(paint(b, c, 0.06)); }
        const l = wobble(new THREE.IcosahedronGeometry(0.2, 0), 0.03); place(l, x, BED + 0.1, z, 0, 0, 0, [1.2, 0.6, 1.2]); add(paint(l, "#4a7a2c", 0.1));
      } else if (kind === 1) {
        // a rose bush
        const l = wobble(new THREE.IcosahedronGeometry(0.34, 1), 0.04); place(l, x, BED + 0.32, z, 0, 0, 0, [1, 0.9, 1]); add(paint(l, "#3d6a28", 0.1, 0.3));
        const rc = ["#e2607f", "#f29db3", "#fff1e8", "#d9405e"][Math.floor(rnd() * 4)];
        for (let k = 0; k < 7; k++) { const r = new THREE.IcosahedronGeometry(R(0.055, 0.075), 0); const a = R(0, 6.3), b = R(0.2, 1.3); place(r, x + Math.cos(a) * Math.sin(b) * 0.33, BED + 0.32 + Math.cos(b) * 0.3, z + Math.sin(a) * Math.sin(b) * 0.33); add(paint(r, rc, 0.05)); }
      } else {
        // tall white daisies and yellow coneflowers
        const pc = rnd() < 0.5 ? "#fffaf0" : "#f5c84a";
        for (let k = 0; k < 6; k++) {
          const fx = x + R(-0.2, 0.2), fz = z + R(-0.2, 0.2), fh = R(0.45, 0.7);
          const st = new THREE.CylinderGeometry(0.008, 0.01, fh, 3); place(st, fx, BED + fh / 2, fz); add(paint(st, "#4f7e2c", 0.05));
          const p = new THREE.CylinderGeometry(0.07, 0.03, 0.025, 7); place(p, fx, BED + fh, fz); add(paint(p, pc, 0.05));
          const c = new THREE.IcosahedronGeometry(0.025, 0); place(c, fx, BED + fh + 0.02, fz); add(paint(c, "#8a5a20", 0.04));
        }
        const l = wobble(new THREE.IcosahedronGeometry(0.22, 0), 0.03); place(l, x, BED + 0.12, z, 0, 0, 0, [1.2, 0.7, 1.2]); add(paint(l, "#4f8a2e", 0.1));
      }
    }
  }

  // ---------------------------------------------------------------- bench under the rose arch
  const tube = (a, b, r0, r1, sides, color, jit = 0.08) => {
    const d = b.clone().sub(a), L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1);
    g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate(a.x, a.y, a.z);
    add(paint(g, color, jit));
  };
  // local frame helper: build at the origin facing +z, then turn and move
  const group = (build, x, z, rot) => {
    const before = parts.length;
    build();
    const m = new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), V(1, 1, 1));
    for (let i = before; i < parts.length; i++) parts[i].applyMatrix4(m);
  };
  {
    const WOOD = "#9a7048", WOOD2 = "#86603d";
    group(() => {
      const box = (w, h, d, x, y, z, c = WOOD, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); place(g, x, y, z, 0, rx); add(paint(g, c, 0.06)); };
      for (const sx of [-0.66, 0.66]) {
        box(0.07, 0.66, 0.07, sx, 0.33, 0.19, WOOD2);
        box(0.07, 0.98, 0.07, sx, 0.49, -0.24, WOOD2, -0.12);
        box(0.09, 0.04, 0.56, sx, 0.66, -0.02);
      }
      for (let i = 0; i < 4; i++) box(1.42, 0.04, 0.1, 0, 0.45, -0.16 + i * 0.11);
      box(1.4, 0.07, 0.05, 0, 0.94, -0.33, WOOD, -0.2);
      for (let i = 0; i < 9; i++) box(0.07, 0.36, 0.025, -0.56 + i * 0.14, 0.74, -0.295, WOOD, -0.2);
    }, -4.05, -2.06, 0.52);
    // the arch: square posts, a round top, trellis between, smothered in roses
    group(() => {
      const W2 = 0.72, legH = 1.6, D = 0.25;
      for (const f of [-D, D]) for (const sx of [-W2, W2]) { const g = new THREE.BoxGeometry(0.11, legH, 0.11); place(g, sx, legH / 2, f); add(paint(g, "#8a6444", 0.06)); }
      for (const f of [-D, D]) {
        const g = new THREE.TorusGeometry(W2, 0.055, 4, 10, Math.PI); place(g, 0, legH, f); add(paint(g, "#8a6444", 0.06));
      }
      for (let i = 0; i < 70; i++) {
        const t = rnd(), per = 2 * legH + Math.PI * W2;
        let dd = t * per, x, y;
        if (dd < legH) [x, y] = [-W2, dd];
        else if ((dd -= legH) < Math.PI * W2) { const u = Math.PI - dd / W2; [x, y] = [Math.cos(u) * W2, legH + Math.sin(u) * W2]; }
        else [x, y] = [W2, legH - (dd - Math.PI * W2)];
        const leaf = wobble(new THREE.IcosahedronGeometry(R(0.14, 0.22), 0), 0.03);
        place(leaf, x + R(-0.08, 0.08), y, R(-D - 0.08, D + 0.08));
        add(paint(leaf, ["#4f7e2c", "#5e8f33", "#466f28"][i % 3], 0.1, 0.4));
        if (rnd() < 0.55) {
          const rose = new THREE.IcosahedronGeometry(R(0.05, 0.075), 0);
          place(rose, x + R(-0.12, 0.12), y + R(-0.08, 0.08), R(-D - 0.14, D + 0.14));
          add(paint(rose, ["#f29db3", "#f7c2c8", "#e9819f"][i % 3], 0.06));
        }
      }
    }, -4.68, -2.87, 0.52);
  }

  // ---------------------------------------------------------------- birdbath, ferns, lavender
  {
    const bb = new THREE.LatheGeometry([[0.0, 0], [0.26, 0], [0.24, 0.06], [0.12, 0.12], [0.09, 0.5], [0.12, 0.74], [0.44, 0.84], [0.46, 0.9], [0.4, 0.9], [0.1, 0.82], [0, 0.82]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
    place(bb, 3.14, 0, 0.92);
    add(paint(bb, "#cfcbc0", 0.05));
    const water = new THREE.CircleGeometry(0.39, 10); place(water, 3.14, 0.86, 0.92, 0, -Math.PI / 2); add(paint(water, "#7fb6d6", 0.02));
    // little birds on the rim
    for (const [dx, dz, ry] of [[0.3, -0.2, 0.6], [-0.32, 0.05, 2.4]]) {
      const body = new THREE.IcosahedronGeometry(0.07, 0); place(body, 3.14 + dx, 0.97, 0.92 + dz, ry, 0, 0, [1.4, 1, 1]); add(paint(body, "#8a6a4a", 0.05));
      const head = new THREE.IcosahedronGeometry(0.045, 0); place(head, 3.14 + dx + Math.cos(ry) * 0.08, 1.03, 0.92 + dz - Math.sin(ry) * 0.08); add(paint(head, "#6e543a", 0.05));
    }
  }
  const fern = (x, z, s) => {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R(-0.2, 0.2);
      const L = s * R(0.55, 0.75);
      // a frond: a broad leaf with notched edges, arched out and drooping at the tip
      const sh = new THREE.Shape();
      const m = 6, w = 0.17 * s;
      sh.moveTo(0, 0);
      for (let k = 1; k <= m; k++) { const t = k / m, ww = w * Math.sin(Math.PI * Math.min(1, t * 1.1)); sh.lineTo(ww * 1.15, L * (t - 0.5 / m)); sh.lineTo(ww * 0.6, L * t); }
      for (let k = m; k >= 1; k--) { const t = k / m, ww = w * Math.sin(Math.PI * Math.min(1, t * 1.1)); sh.lineTo(-ww * 0.6, L * t); sh.lineTo(-ww * 1.15, L * (t - 0.5 / m)); }
      sh.lineTo(0, 0);
      const g = new THREE.ShapeGeometry(sh, 1);
      // bend: lift the base, let the tip fall
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = p.getY(k) / L; p.setZ(k, Math.sin(t * Math.PI * 0.9) * L * 0.38); }
      g.rotateX(-Math.PI / 2);
      g.rotateY(-a + Math.PI / 2);
      g.translate(x, 0.03, z);
      add(paint(g, ["#5f9a36", "#6fab3e", "#57902f"][i % 3], 0.08));
    }
  };
  const lavender = (x, z, s = 1) => {
    for (let i = 0; i < 11; i++) {
      const a = R(0, 6.3), d = R(0, 0.22) * s, h = R(0.45, 0.7) * s;
      const bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
      tube(V(bx, 0, bz), V(bx + R(-0.06, 0.06), h * 0.65, bz + R(-0.06, 0.06)), 0.012, 0.01, 3, "#6c8a4a");
      const spike = new THREE.ConeGeometry(0.035 * s, h * 0.38, 5);
      place(spike, bx + R(-0.06, 0.06), h * 0.8, bz + R(-0.06, 0.06));
      add(paint(spike, ["#8c6fd0", "#9d7fdc", "#7a5cc0"][i % 3], 0.08));
    }
  };
  for (const [x, z, s] of [[3.86, 0.39, 1.1], [4.5, 1.3, 1.2], [3.7, 1.74, 0.9], [2.75, -0.06, 0.8], [-5.3, -3.2, 1.0], [-3.4, -3.5, 0.9]]) fern(x, z, s);
  for (const [x, z] of [[2.31, 0.69], [2.0, 2.0], [-2.69, 0.69], [-3.3, 1.84], [-1.9, -1.4], [2.2, -1.7]]) lavender(x, z);
  // low clumps of white and pink flowers at the wall's foot
  for (let i = 0; i < 14; i++) {
    const u = Math.PI * (0.15 + (i / 13) * 0.7);
    const x = Math.cos(u) * 3.35, z = -3.6 + Math.sin(u) * 2.3;
    if (Math.abs(x) < 1.6) continue;
    for (let k = 0; k < 5; k++) {
      const f = new THREE.IcosahedronGeometry(0.05, 0);
      place(f, x + R(-0.25, 0.25), R(0.08, 0.2), z + R(-0.2, 0.2));
      add(paint(f, i % 3 ? "#f6f4ee" : "#f3b6c8", 0.05));
    }
    const l = wobble(new THREE.IcosahedronGeometry(0.22, 0), 0.03); place(l, x, 0.08, z, 0, 0, 0, [1.3, 0.5, 1.1]); add(paint(l, "#4f8a2e", 0.1));
  }

  // ---------------------------------------------------------------- a log cabin in the clearing behind the fence
  group(() => {
    const LOG = "#8b6239", LOG2 = "#7a5432";
    const w = 4.2, d = 3.4, h = 2.4, r = 0.15;
    // walls of stacked logs that cross at the corners
    for (let i = 0; i < Math.round(h / (r * 1.8)); i++) {
      const y = r + i * r * 1.8;
      const c = i % 2 ? LOG : LOG2;
      tube(V(-w / 2 - 0.25, y, d / 2), V(w / 2 + 0.25, y, d / 2), r, r, 6, c, 0.1);
      tube(V(-w / 2 - 0.25, y, -d / 2), V(w / 2 + 0.25, y, -d / 2), r, r, 6, c, 0.1);
      tube(V(-w / 2, y + r * 0.9, -d / 2 - 0.25), V(-w / 2, y + r * 0.9, d / 2 + 0.25), r, r, 6, c, 0.1);
      tube(V(w / 2, y + r * 0.9, -d / 2 - 0.25), V(w / 2, y + r * 0.9, d / 2 + 0.25), r, r, 6, c, 0.1);
    }
    // gables, front and back
    for (const z of [d / 2, -d / 2]) {
      const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, 1.4); sh.lineTo(-w / 2, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false });
      place(g, 0, h, z - 0.11); add(paint(g, LOG, 0.08));
    }
    // the roof: two slopes of dark shingle with an overhang
    const slope = Math.atan2(1.4, w / 2), L = Math.hypot(1.4, w / 2) + 0.5;
    for (const sd of [-1, 1]) {
      const g = new THREE.BoxGeometry(L, 0.14, d + 0.9);
      place(g, sd * (w / 4 + 0.1), h + 0.72, 0, 0, 0, -sd * slope);
      add(paint(g, "#7a3f2c", 0.08));
      // shingle rows
      for (let k = 0; k < 5; k++) {
        const s2 = new THREE.BoxGeometry(L * 0.98, 0.05, 0.12);
        place(s2, sd * (w / 4 + 0.1) + sd * 0, h + 0.8, -d / 2 - 0.3 + k * ((d + 0.6) / 4), 0, 0, -sd * slope);
      }
    }
    // stone chimney with a wisp of smoke
    const ch = new THREE.BoxGeometry(0.6, 2.6, 0.6); place(ch, w / 2 - 0.7, h + 0.9, -0.5); add(paint(wobble(ch, 0.03), "#9c958a", 0.1));
    for (let k = 0; k < 0; k++) { const s3 = new THREE.IcosahedronGeometry(0.25 + k * 0.08, 0); place(s3, w / 2 - 0.7 + k * 0.25, h + 2.5 + k * 0.45, -0.5 - k * 0.1); add(paint(s3, "#e8e6e2", 0.04)); }
    // door, porch step, and window frames
    const door = new THREE.BoxGeometry(0.9, 1.7, 0.08); place(door, -0.6, 0.85, d / 2 + 0.16); add(paint(door, "#5e3c22", 0.05));
    const step = new THREE.BoxGeometry(1.6, 0.18, 0.7); place(step, -0.6, 0.09, d / 2 + 0.5); add(paint(step, "#a39a8c", 0.06));
    for (const x of [0.9]) {
      const f = new THREE.BoxGeometry(0.9, 0.8, 0.08); place(f, x, 1.4, d / 2 + 0.17); add(paint(f, "#6e4a2a", 0.05));
    }
    // a wood pile by the wall
    for (let k = 0; k < 9; k++) tube(V(-w / 2 - 0.4, 0.12 + Math.floor(k / 3) * 0.2, -1 + (k % 3) * 0.22), V(-w / 2 - 1.1, 0.12 + Math.floor(k / 3) * 0.2, -1 + (k % 3) * 0.22), 0.1, 0.1, 6, "#a77a4c", 0.1);
  }, -7.5, -16, 0.35);
  // the cabin's windows glow warm
  {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.6), H.win);
    const m = new THREE.Matrix4().compose(V(-7.5, 0, -16), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)), V(1, 1, 1));
    win.position.set(0.9, 1.4, 3.4 / 2 + 0.22).applyMatrix4(m);
    win.rotation.y = 0.35;
    scene.add(win);
  }

  // ---------------------------------------------------------------- mountains, a cliff and a waterfall
  {
    const mountain = (x, z, rad, h, snowLine) => {
      const g = wobble(new THREE.ConeGeometry(rad, h, 11, 5), rad * 0.06).toNonIndexed();
      g.translate(x, h / 2 - 2, z);
      const p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i += 3) {
        const yc = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / h;
        const k = 0.92 + rnd() * 0.16;
        const cc = yc > snowLine ? col("#f3f4f6") : yc > 0.38 ? col("#8f8a86") : yc > 0.12 ? col("#6f8a4c") : col("#5d7d3c");
        for (let j = 0; j < 3; j++) { c[(i + j) * 3] = cc.r * k; c[(i + j) * 3 + 1] = cc.g * k; c[(i + j) * 3 + 2] = cc.b * k; }
      }
      g.setAttribute("color", new THREE.BufferAttribute(c, 3));
      g.deleteAttribute("uv");
      parts.push(g);
    };
    mountain(42, -115, 48, 46, 0.72);
    mountain(-60, -140, 55, 40, 0.75);
    mountain(5, -165, 60, 52, 0.7);
    // the cliff the water falls from, with a pool and foam at its foot
    const cx = 26, cz = -62;
    const cliff = wobble(new THREE.BoxGeometry(16, 18, 8, 4, 4, 2), 0.6);
    place(cliff, cx, 8, cz - 4);
    add(paint(cliff, "#7a736b", 0.1, 0.3));
    for (let k = 0; k < 7; k++) { const t = wobble(new THREE.IcosahedronGeometry(R(1.6, 2.6), 0), 0.2); place(t, cx + R(-9, 9), 17 + R(0, 1.5), cz - 4 + R(-3, 3)); add(paint(t, "#5d8a3c", 0.1, 0.4)); }
    const pool = new THREE.CircleGeometry(6, 14); place(pool, cx, 0.12, cz + 3.5, 0, -Math.PI / 2, 0, [1, 0.55, 1]); add(paint(pool, "#5fa6cf", 0.04));
    for (let k = 0; k < 9; k++) { const r2 = wobble(new THREE.IcosahedronGeometry(R(0.4, 0.9), 0), 0.08); place(r2, cx + R(-5, 5), 0.2, cz + 2.5 + R(-2.6, 2.6)); add(paint(r2, "#9c968d", 0.1)); }
    // the falling water: a ribbon down the cliff face, bright at the lip, white foam below
    const wc = document.createElement("canvas"); wc.width = 64; wc.height = 256;
    const wx = wc.getContext("2d");
    wx.fillStyle = "#86c0e2"; wx.fillRect(0, 0, 64, 256);
    for (let k = 0; k < 60; k++) { wx.fillStyle = `rgba(240,250,255,${R(0.35, 0.8)})`; wx.fillRect(R(0, 60), R(0, 256), R(2, 7), R(20, 70)); }
    const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1.5, 2.5); wt.colorSpace = THREE.SRGBColorSpace;
    H.water = wt; H.fall.map = wt;
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 17.5), H.fall);
    fm.position.set(cx, 8.9, cz + 0.9);
    scene.add(fm);
    const foam = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 1.05, 1.08) });
    for (let k = 0; k < 12; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.35, 0.7), 0), foam); f.position.set(cx + R(-2, 2), R(0.1, 0.6), cz + R(0.2, 1.6)); scene.add(f); }
  }

  // ---------------------------------------------------------------- clouds
  for (const [x, y, z, s] of [[-60, 60, -160, 1.4], [40, 70, -190, 1.8], [-130, 50, -110, 1.2], [110, 55, -140, 1.3], [0, 85, -230, 2]]) {
    for (let k = 0; k < 6; k++) {
      const g = new THREE.IcosahedronGeometry(R(5, 9) * s, 1);
      place(g, x + R(-12, 12) * s, y + R(-2, 4) * s, z + R(-4, 4) * s, 0, 0, 0, [1.3, 0.75, 1]);
      const m = new THREE.Mesh(g, H.cloud);
      scene.add(m);
    }
  }


  return parts;
}
