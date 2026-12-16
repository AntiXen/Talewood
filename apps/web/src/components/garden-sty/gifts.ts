import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FlowerVariant, GiftKind } from "@/content/gifts";

// Gifts for the stylized garden, in the same low-poly, vertex-coloured style as the garden.
// Each gift is one merged mesh, plus a glow for anything with a flame and a few moving parts.

export type StyGift = {
  id: string;
  kind: GiftKind;
  variant?: FlowerVariant | string | null;
  x: number;
  z: number;
  rot?: number;
  /** 0 = just planted, 1 = seven days or more */
  growth?: number;
  seed?: number;
};

export type BuiltGift = {
  group: THREE.Group;
  /** spots for a warm point light (only the first few get a real light) */
  lights: THREE.Vector3[];
  update?: (t: number) => void;
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const giftMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide });
export const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.6) });

// A pool of warm light on the ground, drawn as a soft additive disc instead of a real light:
// every real light costs every pixel on screen, these cost only the pixels they cover.
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(255,255,255,0.45)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
export const poolMaterial = new THREE.MeshBasicMaterial({ map: typeof document !== "undefined" ? glowTexture() : null, color: new THREE.Color(0.5, 0.3, 0.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
export const lightPool = (r: number) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), poolMaterial);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
};

const PETAL: Record<string, [string, string, number]> = {
  rose: ["#e2607f", "#9a2f4e", 0.7],
  tulip: ["#f08a3d", "#c4552d", 0.45],
  daisy: ["#fffaf0", "#f2b93b", 0.55],
  sunflower: ["#f5c02c", "#6b3f1d", 1.5],
  forgetmenot: ["#7fa9e6", "#f4e08a", 0.32],
  lavender: ["#9b84c9", "#6d5a9c", 0.62],
};

class Maker {
  parts: THREE.BufferGeometry[] = [];
  private s: number;
  constructor(seed: number) {
    this.s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  }
  rnd = () => (this.s = (this.s * 16807) % 2147483647) / 2147483647;
  R = (a: number, b: number) => a + (b - a) * this.rnd();
  add(g: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1], jitter = 0.06) {
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(...s)));
    const ng = g.index ? g.toNonIndexed() : g;
    const n = ng.attributes.position.count,
      a = new Float32Array(n * 3),
      cc = new THREE.Color(c);
    for (let i = 0; i < n; i += 3) {
      const k = 1 + (this.rnd() - 0.5) * 2 * jitter;
      for (let j = 0; j < 3; j++) a.set([cc.r * k, cc.g * k, cc.b * k], (i + j) * 3);
    }
    ng.setAttribute("color", new THREE.BufferAttribute(a, 3));
    if (ng.attributes.uv) ng.deleteAttribute("uv");
    if (!ng.attributes.normal) ng.computeVertexNormals();
    this.parts.push(ng);
    return ng;
  }
  tube(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, c: string, sides = 5) {
    const d = b.clone().sub(a),
      L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1);
    g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate(a.x, a.y, a.z);
    this.add(g, c);
  }
  mesh() {
    const m = new THREE.Mesh(mergeGeometries(this.parts, false), giftMaterial);
    this.parts.forEach((p) => p.dispose());
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

const flame = (g: THREE.Group, x: number, y: number, z: number, s = 1) => {
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.025 * s, 0.07 * s, 6), flameMaterial);
  f.position.set(x, y + 0.035 * s, z);
  g.add(f);
  return f;
};

function flower(m: Maker, variant: string, growth: number, ox = 0, oz = 0, scale = 1) {
  const [pc, cc, H] = PETAL[variant] ?? PETAL.rose;
  const h = H * (0.35 + 0.65 * growth) * scale;
  const stems = variant === "sunflower" ? 1 : variant === "forgetmenot" ? 6 : 3;
  const leaf = new THREE.IcosahedronGeometry(0.13 * scale, 0);
  m.add(leaf, "#4f8a2e", ox, 0.05, oz, 0, 0, 0, [1.5, 0.5, 1.3], 0.1);
  for (let i = 0; i < stems; i++) {
    const a = (i / stems) * Math.PI * 2 + m.R(0, 1),
      d = stems > 1 ? m.R(0.03, 0.09) * scale : 0;
    const x = ox + Math.cos(a) * d,
      z = oz + Math.sin(a) * d,
      hh = h * m.R(0.8, 1);
    m.tube(V(x, 0, z), V(x, hh, z), 0.012 * scale * (variant === "sunflower" ? 2 : 1), 0.008 * scale, "#4f7e2c", 4);
    if (variant === "sunflower") m.add(new THREE.ConeGeometry(0.09, 0.2, 3), "#4f8a2e", x + 0.07, hh * 0.5, z, 0, 0, 1.1, [1, 1, 0.3]);
    if (growth < 0.3) {
      m.add(new THREE.IcosahedronGeometry(0.035 * scale, 0), "#6c9a3a", x, hh, z, 0, 0, 0, [1, 1.5, 1]);
      continue;
    }
    const open = Math.min(1, (growth - 0.3) / 0.7) * 0.6 + 0.4;
    switch (variant) {
      case "tulip":
        m.add(new THREE.CylinderGeometry(0.05 * scale, 0.03 * scale, 0.09 * scale, 6, 1, true), pc, x, hh + 0.04 * scale, z, 0, 0, 0, [open + 0.2, 1, open + 0.2]);
        break;
      case "lavender":
        m.add(new THREE.ConeGeometry(0.03 * scale, 0.22 * scale, 5), pc, x, hh + 0.08 * scale, z, 0, Math.PI);
        break;
      case "forgetmenot":
        for (let k = 0; k < 4; k++) m.add(new THREE.CylinderGeometry(0.025 * scale * open, 0.01, 0.01, 5), pc, x + m.R(-0.03, 0.03), hh + m.R(0, 0.03), z + m.R(-0.03, 0.03));
        break;
      case "rose":
        m.add(new THREE.IcosahedronGeometry(0.055 * scale * (0.6 + open * 0.5), 0), pc, x, hh, z, m.R(0, 3));
        m.add(new THREE.IcosahedronGeometry(0.035 * scale, 0), cc, x, hh + 0.03 * scale, z, m.R(0, 3));
        break;
      default: {
        // daisy and sunflower: a ring of petals round a dark or golden middle
        const r = (variant === "sunflower" ? 0.17 : 0.06) * scale * open;
        m.add(new THREE.CylinderGeometry(r, r * 0.4, 0.02 * scale, 10), pc, x, hh, z, 0, variant === "sunflower" ? 1.2 : 0);
        m.add(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.035 * scale, 8), cc, x + (variant === "sunflower" ? 0.012 : 0), hh + 0.01, z, 0, variant === "sunflower" ? 1.2 : 0);
      }
    }
  }
}

export function buildStyGift(s: StyGift): BuiltGift {
  const m = new Maker(s.seed ?? s.x * 977 + s.z * 131 + 7);
  const g = new THREE.Group();
  const lights: THREE.Vector3[] = [];
  let update: ((t: number) => void) | undefined;
  const R = m.R;
  switch (s.kind) {
    case "flower":
      flower(m, s.variant ?? "rose", s.growth ?? 1);
      break;
    case "bouquet": {
      m.add(new THREE.ConeGeometry(0.12, 0.32, 6, 1, true), "#e8dcc2", 0, 0.12, 0.05, 0, 1.25);
      m.add(new THREE.TorusGeometry(0.06, 0.012, 4, 8), "#b08850", 0, 0.12, 0.0, 0, 1.25);
      for (let k = 0; k < 9; k++) {
        const c = ["#e2607f", "#fffaf0", "#f5c02c", "#9b84c9", "#f29db3"][k % 5];
        m.add(new THREE.IcosahedronGeometry(R(0.04, 0.06), 0), c, R(-0.1, 0.1), R(0.07, 0.17), -0.18 + R(-0.06, 0.06));
      }
      for (let k = 0; k < 5; k++) m.add(new THREE.ConeGeometry(0.03, 0.14, 3), "#4f8a2e", R(-0.1, 0.1), 0.1, -0.2 + R(-0.05, 0.05), 0, -1.2);
      break;
    }
    case "wreath": {
      m.tube(V(-0.18, 0, -0.1), V(0, 0.62, 0), 0.015, 0.012, "#7a5a3a");
      m.tube(V(0.18, 0, -0.1), V(0, 0.62, 0), 0.015, 0.012, "#7a5a3a");
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        m.add(new THREE.IcosahedronGeometry(0.06, 0), ["#4f7e2c", "#5e8f33", "#466f28"][k % 3], Math.cos(a) * 0.2, 0.42 + Math.sin(a) * 0.2, 0.04, R(0, 3));
        if (k % 3 === 0) m.add(new THREE.IcosahedronGeometry(0.035, 0), k % 2 ? "#f29db3" : "#fffaf0", Math.cos(a) * 0.2, 0.42 + Math.sin(a) * 0.2, 0.09);
      }
      break;
    }
    case "candle":
      m.add(new THREE.CylinderGeometry(0.05, 0.055, 0.2, 8), "#f4ecd8", 0, 0.1, 0);
      lights.push(V(0, 0.28, 0));
      flame(g, 0, 0.2, 0);
      break;
    case "tealight":
      m.add(new THREE.CylinderGeometry(0.06, 0.055, 0.1, 8, 1, true), "#bcd8e4", 0, 0.05, 0);
      m.add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8), "#f4ecd8", 0, 0.03, 0);
      lights.push(V(0, 0.15, 0));
      flame(g, 0, 0.045, 0, 0.8);
      break;
    case "porchlight": {
      m.add(new THREE.CylinderGeometry(0.03, 0.035, 0.9, 6), "#5e4630", 0, 0.45, 0);
      m.tube(V(0, 0.88, 0), V(0.22, 0.95, 0), 0.015, 0.015, "#5e4630");
      for (const [w, h, y] of [[0.2, 0.03, 0.63], [0.16, 0.03, 0.9], [0.22, 0.04, 0.93]] as const) m.add(new THREE.BoxGeometry(w, h, w), "#8a6a35", 0.22, y, 0);
      for (const [dx, dz] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]]) m.add(new THREE.BoxGeometry(0.015, 0.27, 0.015), "#8a6a35", 0.22 + dx, 0.77, dz);
      m.add(new THREE.ConeGeometry(0.15, 0.12, 4), "#7a5c2c", 0.22, 1.01, 0, Math.PI / 4);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.1), flameMaterial);
      glass.position.set(0.22, 0.76, 0);
      g.add(glass);
      lights.push(V(0.22, 0.76, 0));
      break;
    }
    case "heart": {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.1);
      sh.bezierCurveTo(0.14, 0.0, 0.14, 0.12, 0.06, 0.12);
      sh.bezierCurveTo(0.02, 0.12, 0, 0.09, 0, 0.07);
      sh.bezierCurveTo(0, 0.09, -0.02, 0.12, -0.06, 0.12);
      sh.bezierCurveTo(-0.14, 0.12, -0.14, 0.0, 0, -0.1);
      m.add(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 5 }), "#e7a1a8", 0, 0.12, 0, 0, -0.35);
      break;
    }
    case "pawstone": {
      m.add(new THREE.CylinderGeometry(0.2, 0.21, 0.05, 9), "#bdb6aa", 0, 0.025, 0);
      for (const [x, z, r] of [[0, 0.04, 0.055], [-0.07, -0.04, 0.025], [-0.025, -0.08, 0.027], [0.025, -0.08, 0.027], [0.07, -0.04, 0.025]] as const)
        m.add(new THREE.CylinderGeometry(r, r, 0.012, 7), "#7a7368", x, 0.055, z, 0, 0, 0, [1, 1, 1.15]);
      break;
    }
    case "frame": {
      for (const [w, h, x, y] of [[0.36, 0.035, 0, 0.42], [0.36, 0.035, 0, 0.1], [0.035, 0.35, -0.165, 0.26], [0.035, 0.35, 0.165, 0.26]] as const) m.add(new THREE.BoxGeometry(w, h, 0.03), "#a8783e", x, y, 0, 0, -0.18);
      m.add(new THREE.BoxGeometry(0.3, 0.3, 0.01), "#efe6d4", 0, 0.26, -0.005, 0, -0.18);
      m.tube(V(0, 0, -0.18), V(0, 0.32, -0.03), 0.012, 0.012, "#7a5a3a");
      break;
    }
    case "pinwheel": {
      m.tube(V(0, 0, 0), V(0, 0.7, 0), 0.012, 0.01, "#e9e2d2");
      const wheel = new Maker(7);
      ["#e2607f", "#f5c02c", "#7fa9e6", "#7fc47a"].forEach((c, k) => {
        const t = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0.14, 0.02, 0), V(0.02, 0.14, 0)]);
        t.computeVertexNormals();
        wheel.add(t, c, 0, 0, 0, 0, 0, (k * Math.PI) / 2);
      });
      const wm = wheel.mesh();
      wm.position.set(0, 0.7, 0.03);
      g.add(wm);
      update = (t) => (wm.rotation.z = -t * 2.4);
      break;
    }
    case "ball":
      m.add(new THREE.IcosahedronGeometry(0.065, 1), "#d6e04a", 0, 0.065, 0);
      break;
    case "rope":
      m.tube(V(-0.12, 0.03, 0), V(0.12, 0.03, 0.02), 0.025, 0.025, "#d84a4a", 6);
      for (const x of [-0.14, 0.14]) m.add(new THREE.TorusGeometry(0.04, 0.02, 4, 8), "#f1ece2", x, 0.035, 0.01, 0, Math.PI / 2);
      break;
    case "mouse":
      m.add(new THREE.IcosahedronGeometry(0.05, 0), "#9a948c", 0, 0.04, 0, 0, 0, 0, [1.6, 0.9, 1]);
      for (const z of [-0.025, 0.025]) m.add(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 6), "#e7a1a8", 0.05, 0.08, z, 0, 0, Math.PI / 2);
      m.tube(V(-0.07, 0.03, 0), V(-0.17, 0.01, 0.05), 0.006, 0.004, "#7a746c", 3);
      break;
    case "bone":
      m.tube(V(-0.08, 0.025, 0), V(0.08, 0.025, 0), 0.02, 0.02, "#e8d6b0", 6);
      for (const x of [-0.09, 0.09]) for (const z of [-0.025, 0.025]) m.add(new THREE.IcosahedronGeometry(0.03, 0), "#e8d6b0", x, 0.03, z);
      break;
    case "bowl": {
      const pts = [[0.0, 0], [0.11, 0], [0.13, 0.06], [0.11, 0.065], [0.09, 0.02], [0, 0.02]].map(([r, y]) => new THREE.Vector2(r, y));
      m.add(new THREE.LatheGeometry(pts, 10), "#4f7fc4", 0, 0, 0);
      for (let k = 0; k < 10; k++) m.add(new THREE.IcosahedronGeometry(0.018, 0), "#8a5a30", R(-0.06, 0.06), 0.04, R(-0.06, 0.06));
      break;
    }
    case "collar":
      m.add(new THREE.TorusGeometry(0.09, 0.015, 4, 12), "#c43c4a", 0, 0.015, 0, 0, Math.PI / 2);
      m.add(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 8), "#e0b040", 0.1, 0.02, 0);
      break;
    case "birdbath": {
      const pts = [[0.0, 0], [0.26, 0], [0.24, 0.06], [0.12, 0.12], [0.09, 0.5], [0.12, 0.74], [0.44, 0.84], [0.46, 0.9], [0.4, 0.9], [0.1, 0.82], [0, 0.82]].map(([r, y]) => new THREE.Vector2(r, y));
      m.add(new THREE.LatheGeometry(pts, 10), "#cfcbc0", 0, 0, 0, 0, 0, 0, [1, 1, 1], 0.05);
      m.add(new THREE.CircleGeometry(0.39, 10), "#7fb6d6", 0, 0.86, 0, 0, -Math.PI / 2);
      break;
    }
    case "bench": {
      const WOOD = "#9a7048",
        WOOD2 = "#86603d";
      const box = (w: number, h: number, d: number, x: number, y: number, z: number, c = WOOD, rx = 0) => m.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, 0, rx);
      for (const sx of [-0.66, 0.66]) {
        box(0.07, 0.66, 0.07, sx, 0.33, 0.19, WOOD2);
        box(0.07, 0.98, 0.07, sx, 0.49, -0.24, WOOD2, -0.12);
        box(0.09, 0.04, 0.56, sx, 0.66, -0.02);
      }
      for (let i = 0; i < 4; i++) box(1.42, 0.04, 0.1, 0, 0.45, -0.16 + i * 0.11);
      box(1.4, 0.07, 0.05, 0, 0.94, -0.33, WOOD, -0.2);
      for (let i = 0; i < 9; i++) box(0.07, 0.36, 0.025, -0.56 + i * 0.14, 0.74, -0.295, WOOD, -0.2);
      break;
    }
    case "statue": {
      // a sitting cat in weathered stone
      const S = "#a9a49a";
      m.add(new THREE.IcosahedronGeometry(0.16, 1), S, 0, 0.17, 0, 0, 0, 0, [1, 1.3, 0.9]);
      m.add(new THREE.IcosahedronGeometry(0.1, 1), S, 0, 0.42, 0.04);
      for (const x of [-0.055, 0.055]) m.add(new THREE.ConeGeometry(0.035, 0.08, 4), S, x, 0.52, 0.03);
      for (const x of [-0.06, 0.06]) m.add(new THREE.CylinderGeometry(0.03, 0.035, 0.18, 5), S, x, 0.09, 0.1);
      m.tube(V(0, 0.04, -0.12), V(0.16, 0.03, 0.04), 0.03, 0.02, S);
      m.add(new THREE.CylinderGeometry(0.22, 0.24, 0.06, 8), "#8f8a80", 0, 0.03, 0);
      break;
    }
    case "chime": {
      m.tube(V(0, 0, 0), V(0, 1.5, 0), 0.03, 0.025, "#5e4630");
      m.tube(V(0, 1.45, 0), V(0.3, 1.5, 0), 0.015, 0.015, "#5e4630");
      const bar = new Maker(3);
      bar.add(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 8), "#8a6a35", 0, -0.12, 0);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        bar.add(new THREE.CylinderGeometry(0.012, 0.012, 0.22 + k * 0.04, 5), "#c9c4b8", Math.cos(a) * 0.06, -0.26 - k * 0.02, Math.sin(a) * 0.06);
      }
      const bm = bar.mesh();
      bm.position.set(0.3, 1.5, 0);
      g.add(bm);
      update = (t) => {
        bm.rotation.z = Math.sin(t * 1.3) * 0.08;
        bm.rotation.x = Math.sin(t * 0.9 + 1) * 0.06;
      };
      break;
    }
    case "cake": {
      m.add(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), "#f4dcc0", 0, 0.05, 0);
      m.add(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 10), "#f29db3", 0, 0.1, 0);
      m.add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), "#f4dcc0", 0, 0.15, 0);
      m.add(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 5), "#7fa9e6", 0, 0.225, 0);
      m.add(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 10), "#efe8dc", 0, 0.006, 0);
      lights.push(V(0, 0.32, 0));
      flame(g, 0, 0.26, 0, 0.7);
      break;
    }
    case "butterflies": {
      const wings = ["#f5c02c", "#7fa9e6", "#f29db3", "#ffffff"];
      const flies: { o: THREE.Object3D; l: THREE.Mesh; r: THREE.Mesh; p: number }[] = [];
      for (let k = 0; k < 5; k++) {
        const o = new THREE.Group();
        const wm = new THREE.MeshBasicMaterial({ color: wings[k % 4], side: THREE.DoubleSide });
        const l = new THREE.Mesh(new THREE.CircleGeometry(0.05, 5), wm);
        const r = new THREE.Mesh(new THREE.CircleGeometry(0.05, 5), wm);
        l.position.x = -0.04;
        r.position.x = 0.04;
        o.add(l, r);
        g.add(o);
        flies.push({ o, l, r, p: k * 1.3 });
      }
      update = (t) =>
        flies.forEach((f) => {
          const a = t * 0.5 + f.p;
          f.o.position.set(Math.cos(a) * 0.9 + Math.sin(a * 2.3) * 0.2, 0.7 + Math.sin(a * 1.7) * 0.3, Math.sin(a) * 0.7);
          f.o.rotation.y = -a;
          const w = Math.sin(t * 14 + f.p) * 0.9;
          f.l.rotation.y = w;
          f.r.rotation.y = -w;
        });
      break;
    }
    case "lantern": {
      const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.1, 0.5) }));
      g.add(lm);
      update = (t) => lm.position.set(Math.sin(t * 0.2) * 0.4, 6.5 + Math.sin(t * 0.5) * 0.4, -1 + Math.cos(t * 0.17) * 0.4);
      update(0);
      break;
    }
    case "rainbow": {
      const cols = ["#e86a6a", "#f2a24a", "#f5d55a", "#7cc46a", "#6aa6e0", "#9a7ad0"];
      cols.forEach((c, k) => {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(2.6 - k * 0.13, 0.065, 4, 28, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.38, depthWrite: false, fog: false }));
        g.add(arc);
      });
      break;
    }
  }
  if (m.parts.length) g.add(m.mesh());
  for (const p of lights) {
    const pool = lightPool(p.y > 0.5 ? 0.9 : 0.6);
    pool.position.set(p.x, 0.05, p.z);
    g.add(pool);
  }
  g.position.set(s.x, 0, s.z);
  g.rotation.y = s.rot ?? 0;
  // the rainbow belongs in the sky over the meadow, wherever it was left
  if (s.kind === "rainbow") {
    g.position.set(6, -1, -12);
    g.rotation.y = -0.25;
    g.scale.setScalar(3.2);
  }
  return { group: g, lights, update };
}
