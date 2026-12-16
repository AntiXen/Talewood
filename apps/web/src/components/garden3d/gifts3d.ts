import * as THREE from "three";
import type { CenterpieceId, FlowerVariant, GiftKind } from "@/content/gifts";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { loadModel, partMaterial } from "./assets";
import { Kit } from "./kit";
import { Rng, smooth, lin } from "./util";

export type GiftSpec = {
  id: string;
  kind: GiftKind;
  variant?: FlowerVariant | "bollard" | "wooden" | null;
  x: number;
  z: number;
  rot?: number;
  /** 0 = just planted, 1 = seven days or more */
  growth?: number;
  seed?: number;
};
export type LampDef = { pos: THREE.Vector3; color: THREE.Color; rad: number };
export type Built = {
  group: THREE.Group;
  lamps: LampDef[];
  blob?: [number, number, number, number]; // x, z, radius, strength of the contact shade
  flames: THREE.Group[];
  update?: (t: number, wind: number) => void;
  sky?: { rainbow?: boolean; lantern?: boolean };
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const at = <T extends THREE.Object3D>(o: T, p: THREE.Vector3) => {
  o.position.copy(p);
  return o;
};
const GREEN = lin("#3f6b2a");
const STEM = lin("#4d7a32");

/**
 * Folds every still part of a gift into one mesh per material. A rose is built from dozens of
 * petals; drawn one by one they cost a draw call each, merged they cost one. Parts that move
 * (flames, a pinwheel's hub, chime tubes) and anything with children are left as they are.
 */
// ---------------------------------------------------------------- scanned models for some gifts
// A few gifts are photographed, scanned objects from Poly Haven (CC0). The hand-built shape shows
// at once; the scanned one replaces it when it has loaded. Anything in a "keep" group (a glow, a
// halo) stays.
const scaled = new Map<string, Promise<{ geo: THREE.BufferGeometry; part: Awaited<ReturnType<typeof loadModel>>[number][number] }[]>>();
function modelOfHeight(name: string, height: number) {
  const key = `${name}@${height}`;
  let p = scaled.get(key);
  if (!p) {
    p = loadModel(name).then((m) => {
      const parts = m[0];
      const box = new THREE.Box3();
      for (const part of parts) {
        part.geo.computeBoundingBox();
        box.union(part.geo.boundingBox!);
      }
      const size = box.getSize(new THREE.Vector3()),
        ctr = box.getCenter(new THREE.Vector3());
      const k = height / size.y;
      return parts.map((part) => {
        const geo = part.geo.clone();
        geo.translate(-ctr.x, -box.min.y, -ctr.z);
        geo.scale(k, k, k);
        geo.computeVertexNormals();
        return { geo, part };
      });
    });
    scaled.set(key, p);
  }
  return p;
}
function swapModel(g: THREE.Group, name: string, height: number, extra: Parameters<typeof partMaterial>[1] = {}, skip: (part: string) => boolean = () => false) {
  if (typeof window === "undefined") return;
  modelOfHeight(name, height)
    .then((parts) => {
      for (const c of [...g.children]) if (!c.userData.keep) g.remove(c);
      for (const { geo, part } of parts) {
        if (skip(part.name)) continue;
        const mesh = new THREE.Mesh(geo.clone(), partMaterial(part, extra));
        mesh.layers.enable(1);
        g.add(mesh);
      }
    })
    .catch(() => {});
}

export function mergeStatic(g: THREE.Group, keep: THREE.Object3D[] = []) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const skip = new Set<THREE.Object3D>();
  for (const k of keep) k.traverse((o) => skip.add(o));
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  const rel = new THREE.Matrix4();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || skip.has(o) || o.children.length || Array.isArray(m.material)) return;
    const geo = m.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) geo.deleteAttribute(name);
    rel.multiplyMatrices(inv, m.matrixWorld);
    geo.applyMatrix4(rel);
    // a mirrored part (scale -1) would turn inside out once baked, so turn its triangles back
    if (rel.determinant() < 0 && geo.index) {
      const ix = geo.index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    }
    const key = `${m.material.uuid}|${geo.index ? "i" : "n"}|${Object.keys(geo.attributes).sort().join(",")}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { mat: m.material, geos: [], meshes: [] }));
    b.geos.push(geo);
    b.meshes.push(m);
  });
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) {
      b.geos.forEach((x) => x.dispose());
      continue;
    }
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((x) => x.dispose());
    if (!merged) continue;
    for (const m of b.meshes) m.parent?.remove(m);
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.renderOrder = b.meshes[0].renderOrder;
    g.add(mesh);
  }
  return g;
}

/**
 * How much larger than life each gift is drawn. True to scale a collar or a candle is a few
 * pixels from the path; a gift has to read as a gift, so the small ones are drawn generously.
 */
const GIFT_SCALE: Partial<Record<GiftKind, number>> = {
  ball: 1.9, rope: 1.9, mouse: 2, bone: 1.9, bowl: 1.7, collar: 2, heart: 1.8, pawstone: 1.7, frame: 1.7,
  tealight: 1.9, candle: 1.6, flower: 1.3, bouquet: 1.2, wreath: 1.5, cake: 1.5, pinwheel: 1.4,
  porchlight: 1.25, chime: 1.3, lantern: 1.5, butterflies: 1.4, rainbow: 1.4, birdbath: 1.15, statue: 1.25, bench: 1,
};
export const giftScale = (k: GiftKind) => GIFT_SCALE[k] ?? 1.3;

// ------------------------------------------------------------------ flowers
function flower(k: Kit, variant: FlowerVariant, growth: number, seed: number): THREE.Group {
  const r = new Rng(seed);
  const g = new THREE.Group();
  const up = smooth(0, 0.6, growth); // height comes first
  const open = smooth(0.15, 1, growth); // then the bloom opens
  const stemM = k.c(...STEM, 0.05, 0.3, { flex: 0.4 });
  const leafM = k.c(...GREEN, 0.08, 0.45, { flex: 0.4, side: THREE.DoubleSide });
  const leafGeo = k.petalGeometry(0.05, 0.14, 0.4);

  const stem = (top: THREE.Vector3, rad: number, leaves = 2) => {
    const bend = V(r.range(-0.04, 0.04), 0, r.range(-0.04, 0.04));
    const mid = top.clone().multiplyScalar(0.5).add(bend);
    g.add(k.tube([V(0, 0, 0), mid, top], rad, stemM, 10, 5));
    for (let i = 0; i < leaves; i++) {
      const t = 0.2 + (0.55 * i) / Math.max(1, leaves);
      const m = new THREE.Mesh(leafGeo, leafM);
      m.position.copy(top).multiplyScalar(t);
      m.rotation.set(0.9 + r.range(-0.2, 0.2), r.range(0, Math.PI * 2), 0);
      m.scale.setScalar(0.6 + 0.6 * up);
      g.add(m);
    }
  };
  const ring = (center: THREE.Vector3, count: number, w: number, l: number, col: [number, number, number], tilt: number, cup = 0.3, twist = 0) => {
    const pm = k.c(...col, 0.08, 0.55, { flex: 0.4, side: THREE.DoubleSide });
    const geo = k.petalGeometry(w, l, cup);
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(geo, pm);
      p.position.copy(center);
      p.rotation.order = "YXZ";
      p.rotation.y = (i / count) * Math.PI * 2 + twist;
      p.rotation.x = tilt;
      g.add(p);
    }
  };

  if (variant === "rose") {
    // a small shrub rose: three canes with thorns, compound leaves of five toothed leaflets,
    // and blooms built petal by petal on a golden-angle spiral, tight at the heart
    const H = 0.8 * (0.4 + 0.6 * up);
    const cane = k.c(...lin("#3d5a26"), 0.12, 0.25, { flex: 0.4 });
    const thornM = k.c(...lin("#6a3a22"), 0.2, 0.1, { flex: 0.4 });
    const leafM = k.c(...lin("#2f5a22"), 0.35, 0.35, { flex: 0.4, side: THREE.DoubleSide, vertexColors: true });
    const leaflet = k.leafGeometry(0.036, 0.058, { fold: 0.35, curl: 0.18, serr: 0.18, teeth: 7 });
    // a full bunch: six blooms at staggered heights over a crown of canes, and a few buds
    const heads = [
      V(0, H, 0.02),
      V(0.16, H * 0.86, 0.08),
      V(-0.15, H * 0.8, 0.05),
      V(0.08, H * 0.74, -0.15),
      V(-0.1, H * 0.68, -0.12),
      V(0.22, H * 0.64, -0.04),
      V(-0.22, H * 0.6, 0.1),
    ];
    const buds = new Set([5, 6]);
    const petalCol = lin("#e2607f");
    heads.forEach((h, hi) => {
      const bend = V(r.range(-0.05, 0.05), 0, r.range(-0.05, 0.05));
      const pts = [V(h.x * 0.15, 0, h.z * 0.15), h.clone().multiplyScalar(0.5).add(bend), h.clone()];
      g.add(k.taperTube(pts, 0.009, 0.005, cane, 14, 7));
      const curve = new THREE.CatmullRomCurve3(pts);
      // thorns, hooked slightly downward
      for (let t = 0; t < 6; t++) {
        const u = 0.12 + t * 0.13;
        const at0 = curve.getPointAt(u);
        const th = new THREE.Mesh(new THREE.ConeGeometry(0.0035, 0.014, 5), thornM);
        const a = r.range(0, Math.PI * 2);
        th.position.copy(at0).add(V(Math.cos(a) * 0.007, 0, Math.sin(a) * 0.007));
        th.rotation.set(Math.sin(a) * 1.3 + 0.4, 0, -Math.cos(a) * 1.3);
        g.add(th);
      }
      // compound leaves along the cane
      for (let li = 0; li < (hi < 4 ? 3 : 2); li++) {
        const u = 0.28 + li * 0.2;
        const base = curve.getPointAt(u);
        const yaw = r.range(0, Math.PI * 2) + li * 2.2;
        const out = V(Math.cos(yaw), 0.35, Math.sin(yaw)).normalize();
        const len = 0.1 * (0.6 + 0.4 * up);
        const tip = base.clone().addScaledVector(out, len);
        g.add(k.taperTube([base, base.clone().addScaledVector(out, len * 0.5).add(V(0, 0.01, 0)), tip], 0.0025, 0.0015, cane, 6, 4));
        const place = (pt: THREE.Vector3, side: number, s: number) => {
          const m = new THREE.Mesh(leaflet, leafM);
          m.position.copy(pt);
          m.rotation.order = "YXZ";
          m.rotation.y = -yaw + Math.PI / 2 + side * 1.1;
          m.rotation.x = -1.15 + r.range(-0.15, 0.15);
          m.rotation.z = side * 0.25;
          m.scale.setScalar(s * (0.6 + 0.4 * up));
          g.add(m);
        };
        place(tip, 0, 1.1);
        for (const f of [0.45, 0.75]) {
          const pt = base.clone().lerp(tip, f);
          place(pt, 1, 0.9);
          place(pt, -1, 0.9);
        }
      }
      const o = buds.has(hi) ? 0 : open * (hi === 0 ? 1 : r.range(0.7, 0.95));
      if (o < 0.15) {
        g.add(at(k.ball(0.03, k.c(...petalCol, 0.2, 0.4, { flex: 0.4 }), 1, 1.5, 1), h.clone().add(V(0, 0.015, 0))));
      } else {
        const N = 26;
        const pm = k.c(...petalCol, 0.25, 0.55, { flex: 0.4, side: THREE.DoubleSide });
        const pmIn = k.c(...(petalCol.map((c) => c * 0.62) as [number, number, number]), 0.25, 0.5, { flex: 0.4, side: THREE.DoubleSide });
        for (let i = 0; i < N; i++) {
          const f = i / (N - 1); // 0 heart, 1 outermost
          const w = 0.026 + 0.04 * f,
            l = 0.03 + 0.034 * f;
          const p = new THREE.Mesh(k.petalGeometry(w, l, 0.75 - 0.3 * f), f < 0.35 ? pmIn : pm);
          p.position.copy(h).add(V(0, 0.022 - 0.012 * f, 0));
          p.rotation.order = "YXZ";
          p.rotation.y = i * 2.39996;
          p.rotation.x = -0.05 - o * (0.15 + 1.05 * f * f) + r.range(-0.06, 0.06);
          g.add(p);
        }
      }
      ring(h.clone().add(V(0, -0.006, 0)), 5, 0.018, 0.045, GREEN, 2.1, 0.2);
    });
  } else if (variant === "tulip") {
    const lm = k.c(...GREEN, 0.08, 0.4, { flex: 0.35, side: THREE.DoubleSide });
    const cols = ["#f05a2a", "#ffcf3a", "#e8345a"];
    for (let t = 0; t < 3; t++) {
      const a = t * 2.1 + r.range(-0.3, 0.3),
        d = t === 0 ? 0 : 0.09;
      const H = 0.55 * (0.35 + 0.65 * up) * (t === 0 ? 1 : r.range(0.8, 0.92));
      const top = V(Math.cos(a) * d, H, Math.sin(a) * d);
      stem(top, 0.007, 0);
      for (let i = 0; i < 2; i++) {
        const leaf = new THREE.Mesh(k.petalGeometry(0.075, 0.28, 0.6), lm);
        leaf.position.set(top.x * 0.4, 0, top.z * 0.4);
        leaf.rotation.set(0.35, i * Math.PI + a, 0);
        g.add(leaf);
      }
      // the closed cup a tulip is known by: petals standing up round each other
      ring(top.clone().add(V(0, -0.012, 0)), 6, 0.06, 0.1, lin(cols[t]), -0.05 - open * 0.35, 0.85, t);
    }
  } else if (variant === "daisy") {
    for (let s = 0; s < 5; s++) {
      const a = r.range(0, Math.PI * 2),
        d = r.range(0.02, 0.09);
      const H = 0.62 * (0.35 + 0.65 * up) * r.range(0.75, 1);
      const top = V(Math.cos(a) * d, H, Math.sin(a) * d);
      stem(top, 0.004, 1);
      if (open < 0.2) g.add(at(k.ball(0.012, k.c(...GREEN, 0, 0.3, { flex: 0.4 })), top.clone()));
      else {
        ring(top, 14, 0.011, 0.032, lin("#f4f1e6"), -1.25 - open * 0.3 + 1.4 * (1 - open), 0.15);
        const disc = k.ball(0.011, k.c(...lin("#e8b02a"), 0.1, 0.2, { flex: 0.4 }), 1, 0.45, 1);
        disc.position.copy(top).add(V(0, 0.004, 0));
        g.add(disc);
      }
    }
  } else if (variant === "sunflower") {
    // a sunflower: a thick, slightly bowed stem, big heart-shaped leaves on stalks that droop
    // with their own weight, and a heavy head turned toward the visitor
    const H = 1.2 * (0.3 + 0.7 * up);
    const top = V(0.02, H, 0.06);
    const sm = k.c(...lin("#567a2c"), 0.1, 0.3, { flex: 0.16 });
    const stemPts = [V(0, 0, 0), V(0.025, H * 0.4, 0), V(0.01, H * 0.8, 0.02), top];
    g.add(k.taperTube(stemPts, 0.02, 0.012, sm, 18, 8));
    const curve = new THREE.CatmullRomCurve3(stemPts);
    const lm = k.c(...lin("#3f6a24"), 0.25, 0.4, { flex: 0.16, side: THREE.DoubleSide, vertexColors: true });
    const big = k.leafGeometry(0.17, 0.22, { fold: 0.2, curl: 0.55, serr: 0.07, teeth: 11, heart: true, twist: 0.25 });
    for (let i = 0; i < 7; i++) {
      const u = 0.14 + i * 0.1;
      const base = curve.getPointAt(u);
      const yaw = i * 2.4 + 0.6;
      const out = V(Math.cos(yaw), 0.5, Math.sin(yaw)).normalize();
      const pl = 0.07 * (1.2 - u * 0.5);
      const end = base.clone().addScaledVector(out, pl);
      g.add(k.taperTube([base, base.clone().addScaledVector(out, pl * 0.5).add(V(0, 0.01, 0)), end], 0.005, 0.003, sm, 6, 5));
      const m = new THREE.Mesh(big, lm);
      m.position.copy(end);
      m.rotation.order = "YXZ";
      m.rotation.y = -yaw + Math.PI / 2;
      // stalk out, then the blade hangs and turns its face a little toward the light
      m.rotation.x = -0.85 - r.range(0, 0.25);
      m.rotation.z = r.range(-0.35, 0.35);
      m.scale.setScalar((0.6 + 0.4 * up) * (1.25 - u * 0.55));
      g.add(m);
    }
    const head = new THREE.Group();
    head.position.copy(top);
    head.rotation.x = 1.25 - open * 0.2; // nods forward toward the visitor
    g.add(head);
    const R = 0.1 * (0.35 + 0.65 * open);
    // the green back of the head and its pointed bracts
    head.add(at(k.ball(R * 1.02, k.c(...lin("#4f7a2a"), 0.1, 0.3, { flex: 0.16 }), 1, 0.38, 1, 24), V(0, -0.032, 0)));
    ring(V(0, -0.006, 0), 18, 0.02, R * 0.5, lin("#4a7428"), -1.75, 0.3, 0);
    if (open >= 0.15) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.96, 0.018, 48), k.c(1, 1, 1, 0.15, 0.1, { flex: 0.16, map: k.sunflowerDisc() }));
      disc.position.y = 0.006;
      head.add(disc);
      const rays = k.c(...lin("#f4b81c"), 0.15, 0.6, { flex: 0.16, side: THREE.DoubleSide });
      const rays2 = k.c(...lin("#e89a12"), 0.15, 0.6, { flex: 0.16, side: THREE.DoubleSide });
      for (const [n, off, lenK, mat] of [
        [24, 0, 1, rays],
        [21, 0.13, 0.9, rays2],
      ] as const) {
        for (let i = 0; i < n; i++) {
          const rg = k.petalGeometry(0.03, 0.085 * lenK * r.range(0.85, 1.1), 0.35);
          const p = new THREE.Mesh(rg, mat);
          p.rotation.order = "YXZ";
          p.rotation.y = (i / n) * Math.PI * 2 + off;
          p.rotation.x = -Math.PI / 2 + 0.18 + r.range(-0.12, 0.12) + (1 - open) * 1.1;
          p.rotation.z = r.range(-0.2, 0.2);
          p.position.y = 0.004 - off * 0.02;
          p.translateY(R * 0.92);
          p.scale.setScalar(Math.max(0.2, open));
          head.add(p);
        }
      }
    }
  } else if (variant === "forgetmenot") {
    const blue = k.c(...lin("#6f9fe6"), 0.05, 0.5, { flex: 0.4 });
    const eye = k.c(...lin("#f5dc6a"), 0, 0.3, { flex: 0.4 });
    for (let s = 0; s < 9; s++) {
      const a = r.range(0, Math.PI * 2),
        d = r.range(0, 0.12);
      const H = 0.38 * (0.3 + 0.7 * up) * r.range(0.6, 1);
      const top = V(Math.cos(a) * d, H, Math.sin(a) * d);
      stem(top, 0.003, 1);
      const count = open < 0.2 ? 0 : 6;
      for (let i = 0; i < count; i++) {
        const f = k.ball(0.009, blue, 1, 0.35, 1, 8);
        f.position.copy(top).add(V(r.range(-0.03, 0.03), r.range(-0.02, 0.01), r.range(-0.03, 0.03)));
        g.add(f);
        const e = k.ball(0.003, eye, 1, 1, 1, 6);
        e.position.copy(f.position).add(V(0, 0.003, 0));
        g.add(e);
      }
    }
  } else {
    // lavender
    const bud = k.c(...lin("#8d72c4"), 0.05, 0.5, { flex: 0.4 });
    for (let s = 0; s < 14; s++) {
      const a = r.range(0, Math.PI * 2),
        d = r.range(0, 0.1);
      const H = 0.72 * (0.3 + 0.7 * up) * r.range(0.75, 1);
      const top = V(Math.cos(a) * d * 1.6, H, Math.sin(a) * d * 1.6);
      stem(top, 0.0025, 0);
      const spikes = Math.round(4 + 6 * open);
      for (let i = 0; i < spikes; i++) {
        const b = k.ball(0.008, bud, 1, 1.6, 1, 6);
        b.position.copy(top).add(V(0, -i * 0.016, 0));
        g.add(b);
      }
    }
    // grey-green foliage at the base
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(k.petalGeometry(0.012, 0.12, 0.2), k.c(...lin("#6f8a63"), 0.05, 0.3, { flex: 0.35, side: THREE.DoubleSide }));
      m.rotation.set(r.range(0.2, 0.7), r.range(0, Math.PI * 2), 0);
      g.add(m);
    }
  }
  return g;
}

// ------------------------------------------------------------------ the gifts
export function buildGift(k: Kit, s: GiftSpec): Built {
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  g.rotation.y = s.rot ?? 0;
  const lamps: LampDef[] = [];
  const flames: THREE.Group[] = [];
  const r = new Rng(s.seed ?? 1);
  let blob: Built["blob"] = [s.x, s.z, 0.25, 0.35];
  let update: Built["update"];
  let sky: Built["sky"];
  const moving: THREE.Object3D[] = [];
  const addFlame = (h: number, at: THREE.Vector3, strength = 0.06) => {
    const f = k.flame(h);
    f.position.copy(at);
    g.add(f);
    flames.push(f);
    const wp = at.clone().applyAxisAngle(V(0, 1, 0), g.rotation.y).add(g.position).add(V(0, h * 0.6, 0));
    lamps.push({ pos: wp, color: new THREE.Color(1, 0.5, 0.15).multiplyScalar(strength), rad: 0.2 });
  };
  const wax = k.c(0.75, 0.7, 0.6, 0.15, 0.7, { surface: "wax" });
  const stone = (c = 0.13) => k.c(c, c * 1.02, c * 1.05, 0.25, 0, { surface: "stone" });

  switch (s.kind) {
    case "flower": {
      g.add(flower(k, (s.variant === "bollard" || s.variant === "wooden" ? null : s.variant) ?? "rose", s.growth ?? 1, s.seed ?? 3));
      blob = [s.x, s.z, 0.18, 0.25];
      break;
    }
    case "bouquet": {
      // a florist's bouquet laid on the grass: kraft paper over cream tissue, pleated and open
      // at the top, tied with twine round the stems, and a mixed head of roses, lisianthus,
      // eucalyptus and baby's breath. In its own frame the stems run along +y; then it lies down.
      const bq = new THREE.Group();
      bq.rotation.set(0, 0, -Math.PI / 2 + 0.16);
      bq.position.set(-0.17, 0.07, 0);
      g.add(bq);
      const kraft = k.c(...lin("#b4895a"), 0.06, 0.3, { side: THREE.DoubleSide, surface: "rough" });
      const tissue = k.c(...lin("#efe3cf"), 0.05, 0.45, { side: THREE.DoubleSide, surface: "fabric" });
      const pleated = (pts: [number, number][], m: THREE.Material, folds: number, depth: number) => {
        const mesh = k.lathe(pts, m, 40);
        const geo = mesh.geometry as THREE.BufferGeometry;
        const p = geo.attributes.position as THREE.BufferAttribute;
        const top = pts[pts.length - 1][1];
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
          const th = Math.atan2(z, x);
          // soft folds that open toward the mouth, and an uneven rim
          const t = Math.max(0, y / top);
          const f = 1 + depth * t * Math.abs(Math.sin((th * folds) / 2)) + 0.04 * t * Math.sin(th * 5 + 1);
          p.setXYZ(i, x * f, y + 0.02 * t * t * Math.sin(th * 3), z * f);
        }
        geo.computeVertexNormals();
        return mesh;
      };
      bq.add(pleated([[0.024, 0], [0.05, 0.1], [0.098, 0.26], [0.14, 0.4]], kraft, 7, 0.16));
      bq.add(pleated([[0.02, 0.05], [0.044, 0.14], [0.088, 0.3], [0.124, 0.44]], tissue, 9, 0.2));
      // stems out of the tied end, and the twine
      const stemM = k.c(...lin("#4f7330"), 0.1, 0.3);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          rr = 0.014 * Math.sqrt((i + 0.5) / 13);
        bq.add(k.tube([V(Math.cos(a) * rr * 1.4, -0.12 - r.range(0, 0.03), Math.sin(a) * rr * 1.4), V(Math.cos(a) * rr, 0.05, Math.sin(a) * rr), V(Math.cos(a) * rr * 2.5, 0.3, Math.sin(a) * rr * 2.5)], 0.0035, stemM, 6, 4));
      }
      const twine = k.c(...lin("#c8a679"), 0.05, 0.1, { surface: "fabric" });
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0045, 6, 18), twine);
      knot.rotation.x = Math.PI / 2;
      knot.position.y = 0.06;
      bq.add(knot);
      for (const sx of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0035, 6, 14), twine);
        loop.scale.set(1, 0.55, 1);
        loop.position.set(sx * 0.018, 0.06, 0.03);
        loop.rotation.set(0.3, sx * 0.6, sx * 0.4);
        bq.add(loop);
        bq.add(k.tube([V(0, 0.06, 0.028), V(sx * 0.01, 0.035, 0.035), V(sx * 0.016, 0.0, 0.03)], 0.003, twine, 5, 4));
      }
      // the flowers, a loose dome over the mouth of the wrap
      const head = (c: THREE.Vector3, R: number, col: [number, number, number], n: number, openness: number) => {
        const h = new THREE.Group();
        h.position.copy(c);
        h.quaternion.setFromUnitVectors(V(0, 1, 0), c.clone().sub(V(0, 0.28, 0)).normalize());
        bq.add(h);
        const pm = k.c(...col, 0.22, 0.55, { side: THREE.DoubleSide });
        const pmIn = k.c(...(col.map((v) => v * 0.68) as [number, number, number]), 0.22, 0.5, { side: THREE.DoubleSide });
        h.add(k.ball(R * 0.5, pmIn, 1, 1.15, 1, 10));
        for (let i = 0; i < n; i++) {
          const f = i / (n - 1);
          const p = new THREE.Mesh(k.petalGeometry(R * (0.7 + 0.9 * f), R * (0.8 + 0.8 * f), 0.72 - 0.3 * f), f < 0.35 ? pmIn : pm);
          p.rotation.order = "YXZ";
          p.rotation.y = i * 2.39996;
          p.rotation.x = -0.1 - openness * (0.25 + 0.95 * f * f);
          p.position.y = R * 0.2 * (1 - f);
          h.add(p);
        }
      };
      const roses: [number, number, number][] = [lin("#c9405a"), lin("#e3879a"), lin("#b52e48")];
      const spots = [V(0.0, 0.47, 0.02), V(0.07, 0.44, -0.04), V(-0.06, 0.45, 0.05), V(0.03, 0.43, 0.08), V(-0.05, 0.42, -0.07), V(0.08, 0.41, 0.06)];
      spots.forEach((c, i) => head(c, i < 3 ? 0.034 : 0.03, i < 3 ? roses[i] : lin("#f3ecdf"), i < 3 ? 14 : 11, i < 3 ? 0.75 : 1));
      // eucalyptus: round grey-green leaves along arching sprigs
      const euc = k.c(...lin("#8ea596"), 0.18, 0.3, { side: THREE.DoubleSide, vertexColors: true });
      const eLeaf = k.leafGeometry(0.03, 0.034, { fold: 0.04, curl: 0.08 });
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        const a = sIdx * 1.7 + 0.4;
        const from = V(Math.cos(a) * 0.05, 0.3, Math.sin(a) * 0.05),
          to = V(Math.cos(a) * 0.13, 0.5, Math.sin(a) * 0.13);
        bq.add(k.tube([from, from.clone().lerp(to, 0.5).add(V(0, 0.02, 0)), to], 0.002, stemM, 6, 3));
        for (let l = 0; l < 6; l++) {
          const m = new THREE.Mesh(eLeaf, euc);
          m.position.copy(from.clone().lerp(to, 0.2 + l * 0.15));
          m.rotation.set(r.range(-0.8, 0.8), a + (l % 2 ? 1.4 : -1.4), r.range(-0.4, 0.4));
          bq.add(m);
        }
      }
      // baby's breath: clouds of tiny white flowers
      const bb = k.c(0.92, 0.92, 0.88, 0.1, 0.5);
      for (let c = 0; c < 6; c++) {
        const a = c * 1.05 + 0.2;
        const base = V(Math.cos(a) * 0.09, 0.47 + r.range(-0.02, 0.03), Math.sin(a) * 0.09);
        for (let d = 0; d < 7; d++) bq.add(at(k.ball(0.0055, bb, 1, 1, 1, 5), base.clone().add(V(r.range(-0.02, 0.02), r.range(-0.01, 0.025), r.range(-0.02, 0.02)))));
      }
      blob = [s.x, s.z, 0.28, 0.5];
      break;
    }
    case "wreath": {
      const twig = k.c(...lin("#5a4630"), 0.05, 0, { surface: "wood" });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 32), twig);
      ring.position.y = 0.3;
      ring.rotation.x = -0.15;
      g.add(ring);
      const leafM = k.c(...GREEN, 0.1, 0.4, { side: THREE.DoubleSide });
      const lg = k.petalGeometry(0.03, 0.06, 0.3);
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2;
        const m = new THREE.Mesh(lg, leafM);
        m.position.set(Math.cos(a) * 0.17, 0.3 + Math.sin(a) * 0.17, 0.02);
        m.rotation.set(0.4, 0, a + r.range(-0.6, 0.6));
        g.add(m);
      }
      const fl = [lin("#f7f3e8"), lin("#e8a0b4"), lin("#f4d35e")];
      for (let i = 0; i < 10; i++) {
        const a = r.range(0, Math.PI * 2);
        g.add(at(k.ball(0.018, k.c(...fl[i % 3], 0.05, 0.5), 1, 0.6, 1, 8), V(Math.cos(a) * 0.17, 0.3 + Math.sin(a) * 0.17, 0.04)));
      }
      // a little easel
      const wood = k.c(...lin("#6b4a2b"), 0.08, 0, { surface: "wood" });
      for (const sx of [-1, 1]) g.add(k.tube([V(sx * 0.1, 0, 0.05), V(sx * 0.02, 0.5, -0.02)], 0.008, wood, 2, 5));
      g.add(k.tube([V(0, 0, -0.18), V(0, 0.48, -0.03)], 0.008, wood, 2, 5));
      break;
    }
    case "candle": {
      g.add(k.cyl(0.075, 0.08, 0.02, stone(0.1)));
      g.add(k.cyl(0.045, 0.045, 0.2, wax, 18, 0.02));
      addFlame(0.035, V(0, 0.225, 0));
      break;
    }
    case "tealight": {
      const glass = k.c(0.5, 0.42, 0.3, 0.9, 0.8, { side: THREE.DoubleSide });
      g.add(k.lathe([[0.045, 0], [0.05, 0.005], [0.052, 0.09], [0.048, 0.095]], glass, 20));
      g.add(k.cyl(0.038, 0.038, 0.018, k.c(0.55, 0.55, 0.55, 0.6)));
      addFlame(0.022, V(0, 0.02, 0), 0.04);
      break;
    }
    case "porchlight": {
      const iron = k.c(0.03, 0.028, 0.026, 0.6);
      if (s.variant === "bollard") {
        // a short garden bollard: a dark post with a glass lantern head and a little cap
        g.add(k.cyl(0.05, 0.055, 0.03, iron, 12, 0));
        g.add(k.cyl(0.032, 0.036, 0.4, iron, 12, 0.02));
        g.add(k.cyl(0.055, 0.05, 0.02, iron, 12, 0.42));
        const gm = k.glowMat("porch", [5.2, 3.1, 1.2]);
        g.add(k.cyl(0.045, 0.045, 0.1, gm, 12, 0.44));
        g.add(k.cyl(0.075, 0.06, 0.025, iron, 12, 0.54));
        g.add(k.cyl(0.01, 0.06, 0.03, iron, 12, 0.565));
        lamps.push({ pos: V(s.x, 0.5, s.z), color: new THREE.Color(1, 0.62, 0.24).multiplyScalar(0.4), rad: 0.25 });
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.halo, color: new THREE.Color(1, 0.7, 0.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4, fog: false }));
        halo.scale.setScalar(0.35);
        halo.position.set(0, 0.49, 0);
        halo.userData.lampHalo = true;
        g.add(halo);
        blob = [s.x, s.z, 0.1, 0.3];
        break;
      }
      // an antique brass lantern set on the ground (Poly Haven "Lantern_01"), a candle glowing in it
      const keepG = new THREE.Group();
      keepG.userData.keep = true;
      g.add(keepG);
      moving.push(keepG);
      keepG.add(k.cyl(0.03, 0.03, 0.08, k.glowMat("porch", [5.2, 3.1, 1.2]), 10, 0.1));
      // the hand-built stand-in until the scanned lantern arrives
      g.add(k.cyl(0.09, 0.1, 0.03, iron, 8, 0));
      g.add(k.cyl(0.085, 0.085, 0.02, iron, 8, 0.27));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.add(at(k.cyl(0.006, 0.006, 0.25, iron, 4), V(Math.cos(a) * 0.08, 0.02, Math.sin(a) * 0.08)));
      }
      lamps.push({ pos: V(s.x, 0.16, s.z), color: new THREE.Color(1, 0.62, 0.24).multiplyScalar(0.45), rad: 0.25 });
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.halo, color: new THREE.Color(1, 0.7, 0.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45, fog: false }));
      halo.scale.setScalar(0.42);
      halo.position.set(0, 0.15, 0);
      halo.userData.lampHalo = true;
      keepG.add(halo);
      swapModel(g, "lantern", 0.36, { surface: "metal", gloss: 0.6 }, (n) => n.includes("glass"));
      blob = [s.x, s.z, 0.14, 0.4];
      break;
    }
    case "heart": {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.1);
      sh.bezierCurveTo(-0.02, -0.07, -0.12, -0.02, -0.12, 0.05);
      sh.bezierCurveTo(-0.12, 0.12, -0.03, 0.14, 0, 0.08);
      sh.bezierCurveTo(0.03, 0.14, 0.12, 0.12, 0.12, 0.05);
      sh.bezierCurveTo(0.12, -0.02, 0.02, -0.07, 0, -0.1);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4, curveSegments: 18 });
      // a flat stone laid on the ground, just bedded in, not propped up
      const m = new THREE.Mesh(k.roughen(geo, { maxEdge: 0.02, amp: 0.004, chip: 0.006, freq: 26 }), k.c(...lin("#a8908a"), 0.3, 0, { surface: "stone" }));
      m.rotation.set(-Math.PI / 2 + r.range(-0.05, 0.05), 0, r.range(-0.4, 0.4));
      m.position.y = 0.006;
      g.add(m);
      blob = [s.x, s.z, 0.16, 0.4];
      break;
    }
    case "pawstone": {
      g.add(k.cyl(0.19, 0.2, 0.04, stone(0.15), 28));
      const pad = k.c(0.05, 0.05, 0.05, 0.2, 0, { surface: "stone" });
      g.add(at(k.ball(0.055, pad, 1.2, 0.12, 1), V(0, 0.04, 0.03)));
      [-0.075, -0.025, 0.025, 0.075].forEach((x, i) => g.add(at(k.ball(0.022, pad, 1, 0.12, 1.2), V(x, 0.04, -0.055 - (i === 1 || i === 2 ? 0.02 : 0)))));
      blob = [s.x, s.z, 0.22, 0.35];
      break;
    }
    case "frame": {
      const wood = k.c(...lin("#8a5a32"), 0.2, 0, { surface: "wood" });
      const f = new THREE.Group();
      f.position.y = 0.16;
      f.rotation.x = -0.18;
      const W = 0.2,
        H = 0.26,
        t = 0.025;
      f.add(at(k.box(W, t, 0.02, wood), V(0, H / 2 - t, 0)));
      f.add(at(k.box(W, t, 0.02, wood), V(0, -H / 2, 0)));
      f.add(at(k.box(t, H, 0.02, wood), V(-W / 2 + t / 2, -H / 2, 0)));
      f.add(at(k.box(t, H, 0.02, wood), V(W / 2 - t / 2, -H / 2, 0)));
      f.add(at(k.box(W - t, H - t, 0.005, k.c(0.75, 0.72, 0.66, 0.5)), V(0, -H / 2 + t / 2, -0.004)));
      g.add(f);
      g.add(k.tube([V(0, 0.05, -0.02), V(0, 0, -0.12)], 0.006, wood, 2, 4));
      break;
    }
    case "pinwheel": {
      const stick = k.c(...lin("#d8c8a8"), 0.1, 0, { surface: "wood" });
      g.add(k.cyl(0.006, 0.006, 0.6, stick, 6));
      const hub = new THREE.Group();
      hub.position.set(0, 0.6, 0.012);
      g.add(hub);
      const cols = ["#e8505b", "#f4d35e", "#5aa9e6", "#7fc97f"];
      for (let i = 0; i < 4; i++) {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0);
        sh.lineTo(0.11, 0.02);
        sh.quadraticCurveTo(0.12, 0.1, 0.0, 0.11);
        sh.lineTo(0, 0);
        const blade = new THREE.Mesh(new THREE.ShapeGeometry(sh), k.c(...lin(cols[i]), 0.1, 0.5, { side: THREE.DoubleSide }));
        blade.rotation.z = (i * Math.PI) / 2;
        blade.rotation.y = 0.35;
        hub.add(blade);
      }
      hub.add(k.ball(0.012, k.c(0.6, 0.6, 0.6, 0.6)));
      let a = 0;
      moving.push(hub);
      update = (t, wind) => {
        a += (0.02 + 0.25 * wind * (0.6 + 0.4 * Math.sin(t * 0.5))) * 1;
        hub.rotation.z = -a;
      };
      blob = [s.x, s.z, 0.08, 0.2];
      break;
    }
    case "ball": {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 64;
      const x = c.getContext("2d")!;
      x.fillStyle = "#d4e157";
      x.fillRect(0, 0, 128, 64);
      x.strokeStyle = "#f5f5ef";
      x.lineWidth = 4;
      x.beginPath();
      for (let i = 0; i <= 128; i++) x.lineTo(i, 32 + Math.sin((i / 128) * Math.PI * 4) * 16);
      x.stroke();
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = k.mat("ball", { color: "#ffffff", map: tex, canopy: true, trans: 0.2, surface: "fabric" });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), m);
      b.position.y = 0.045;
      b.rotation.set(0.4, r.range(0, 6), 0.3);
      g.add(b);
      blob = [s.x, s.z, 0.07, 0.55];
      break;
    }
    case "rope": {
      const a = k.c(...lin("#2f6fb3"), 0.05, 0.1, { surface: "fabric" }),
        b = k.c(...lin("#e8e2d0"), 0.05, 0.1, { surface: "fabric" });
      const pts = [V(-0.12, 0.03, 0), V(-0.04, 0.035, 0.04), V(0.05, 0.035, -0.03), V(0.12, 0.03, 0.01)];
      g.add(k.tube(pts, 0.016, a, 30, 8));
      g.add(k.tube(pts.map((p) => p.clone().add(V(0, 0.008, 0.006))), 0.012, b, 30, 6));
      g.add(at(k.ball(0.03, a), V(-0.13, 0.03, 0)));
      g.add(at(k.ball(0.03, b), V(0.13, 0.03, 0.01)));
      blob = [s.x, s.z, 0.14, 0.4];
      break;
    }
    case "mouse": {
      const felt = k.c(...lin("#8b8b92"), 0.02, 0.2, { surface: "fabric" });
      g.add(at(k.ball(0.045, felt, 1, 0.75, 1.6), V(0, 0.034, 0)));
      const pink = k.c(...lin("#e8a0b4"), 0.02, 0.4);
      for (const sx of [-1, 1]) g.add(at(k.ball(0.018, pink, 1, 1, 0.3), V(sx * 0.025, 0.065, -0.045)));
      g.add(at(k.ball(0.006, k.c(0.01, 0.01, 0.01, 0.6)), V(0, 0.04, -0.075)));
      g.add(k.tube([V(0, 0.02, 0.07), V(0.04, 0.01, 0.12), V(0.0, 0.005, 0.17)], 0.003, pink, 10, 4));
      blob = [s.x, s.z, 0.08, 0.5];
      break;
    }
    case "bone": {
      const tan = k.c(...lin("#c9955a"), 0.05, 0.1);
      const shaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.1, 4, 10), tan);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.y = 0.02;
      g.add(shaft);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(k.ball(0.024, tan), V(sx * 0.065, 0.022, sz * 0.018)));
      blob = [s.x, s.z, 0.09, 0.45];
      break;
    }
    case "bowl": {
      const steel = k.c(0.35, 0.36, 0.38, 0.9, 0, { surface: "metal" });
      g.add(k.lathe([[0.0, 0.002], [0.09, 0.002], [0.1, 0.01], [0.085, 0.055], [0.078, 0.06], [0.07, 0.025], [0.0, 0.02]], steel, 28));
      const kib = k.c(...lin("#6b3e1f"), 0.1, 0);
      for (let i = 0; i < 26; i++) {
        const a = r.range(0, Math.PI * 2),
          d = r.range(0, 0.06);
        g.add(at(k.ball(0.011, kib, 1, 0.7, 1, 6), V(Math.cos(a) * d, 0.035 + r.range(0, 0.01), Math.sin(a) * d)));
      }
      blob = [s.x, s.z, 0.14, 0.45];
      break;
    }
    case "collar": {
      const red = k.c(...lin("#a8323a"), 0.15, 0.1, { surface: "fabric" });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 32), red);
      ring.scale.set(1, 1, 0.35);
      ring.rotation.x = -Math.PI / 2 + 0.1;
      ring.position.y = 0.012;
      g.add(ring);
      g.add(at(k.box(0.025, 0.02, 0.02, k.c(0.6, 0.55, 0.4, 0.8)), V(0.075, 0.003, 0)));
      const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 16), k.c(0.7, 0.55, 0.18, 0.9));
      tag.position.set(-0.075, 0.003, 0.02);
      g.add(tag);
      blob = [s.x, s.z, 0.1, 0.4];
      break;
    }
    case "butterflies": {
      // a few butterflies circle the spot; the scene animates them
      g.userData.butterflies = 4;
      blob = undefined;
      break;
    }
    case "lantern": {
      sky = { lantern: true };
      blob = undefined;
      break;
    }
    case "rainbow": {
      sky = { rainbow: true };
      blob = undefined;
      break;
    }
    case "cake": {
      const plate = k.c(0.6, 0.6, 0.58, 0.6);
      g.add(k.cyl(0.16, 0.16, 0.01, plate, 28));
      g.add(k.cyl(0.13, 0.13, 0.09, k.c(...lin("#f3e9e0"), 0.15, 0.3, { surface: "wax" }), 28, 0.01));
      g.add(k.cyl(0.135, 0.135, 0.012, k.c(...lin("#e8a0b4"), 0.2, 0.3), 28, 0.09));
      g.add(k.cyl(0.085, 0.085, 0.07, k.c(...lin("#f3e9e0"), 0.15, 0.3, { surface: "wax" }), 24, 0.1));
      g.add(k.cyl(0.09, 0.09, 0.01, k.c(...lin("#e8a0b4"), 0.2, 0.3), 24, 0.165));
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.add(at(k.ball(0.012, k.c(...lin("#c23a46"), 0.3, 0.3)), V(Math.cos(a) * 0.11, 0.1, Math.sin(a) * 0.11)));
      }
      g.add(k.cyl(0.006, 0.006, 0.06, k.c(...lin("#5aa9e6"), 0.2, 0.3), 8, 0.17));
      addFlame(0.018, V(0, 0.232, 0), 0.04);
      break;
    }
    case "birdbath": {
      const st = stone(0.4);
      g.add(k.lathe([[0.16, 0], [0.16, 0.04], [0.06, 0.08], [0.05, 0.6], [0.08, 0.66], [0.3, 0.7], [0.32, 0.78], [0.28, 0.79], [0.2, 0.72], [0.0, 0.71]], st, 32));
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), k.c(0.02, 0.04, 0.05, 2.5));
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.765;
      g.add(water);
      blob = [s.x, s.z, 0.3, 0.4];
      break;
    }
    case "chime": {
      const iron = k.c(0.03, 0.028, 0.026, 0.6);
      g.add(k.tube([V(0, 0, 0), V(0, 1.3, 0), V(0.05, 1.5, 0), V(0.22, 1.52, 0), V(0.3, 1.42, 0)], 0.01, iron, 30, 6));
      const ch = new THREE.Group();
      ch.position.set(0.3, 1.4, 0);
      g.add(ch);
      ch.add(k.cyl(0.07, 0.07, 0.012, k.c(...lin("#7a5a3a"), 0.2, 0, { surface: "wood" }), 16, -0.1));
      const metal = k.c(0.5, 0.48, 0.42, 1.2);
      const tubes: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2,
          L = 0.16 + i * 0.035;
        const tb = k.cyl(0.008, 0.008, L, metal, 8);
        tb.geometry.translate(0, -L, 0);
        tb.position.set(Math.cos(a) * 0.05, -0.1, Math.sin(a) * 0.05);
        ch.add(tb);
        tubes.push(tb);
      }
      moving.push(ch);
      update = (t, wind) => {
        ch.rotation.z = Math.sin(t * 1.3) * 0.08 * wind;
        tubes.forEach((tb, i) => {
          tb.rotation.x = Math.sin(t * (2.1 + i * 0.37) + i) * 0.18 * wind;
          tb.rotation.z = Math.cos(t * (1.7 + i * 0.29) + i * 2) * 0.15 * wind;
        });
      };
      blob = [s.x, s.z, 0.1, 0.3];
      break;
    }
    case "statue": {
      const st = stone(0.17);
      g.add(k.cyl(0.32, 0.34, 0.06, stone(0.12), 32));
      // a dog curled nose to tail
      const dog = new THREE.Group();
      dog.position.set(-0.06, 0.06, 0);
      dog.add(at(k.ball(0.17, st, 1.25, 0.55, 0.95, 24), V(0, 0.08, 0)));
      dog.add(at(k.ball(0.075, st, 1.1, 0.85, 1.2, 18), V(0.12, 0.09, -0.12)));
      dog.add(at(k.ball(0.045, st, 0.8, 0.6, 1.4, 12), V(0.14, 0.06, -0.2)));
      for (const sx of [-1, 1]) dog.add(at(k.ball(0.04, st, 0.5, 1.2, 0.9, 10), V(0.12 + sx * 0.055, 0.13, -0.1)));
      dog.add(k.tube([V(-0.2, 0.05, 0.02), V(-0.12, 0.04, -0.15), V(0.02, 0.04, -0.2)], 0.025, st, 14, 6));
      g.add(dog);
      // a cat curled against it
      const cat = new THREE.Group();
      cat.position.set(0.19, 0.06, 0.06);
      cat.add(at(k.ball(0.1, st, 1, 0.6, 1, 20), V(0, 0.055, 0)));
      cat.add(at(k.ball(0.05, st, 1, 0.85, 1, 14), V(-0.04, 0.07, 0.07)));
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.035, 8), st);
        ear.position.set(-0.04 + sx * 0.025, 0.115, 0.075);
        cat.add(ear);
      }
      cat.add(k.tube([V(0.08, 0.02, -0.05), V(0.06, 0.02, 0.07), V(-0.03, 0.02, 0.12)], 0.016, st, 14, 6));
      g.add(cat);
      // replaced by a scanned concrete cat statue (Poly Haven "concrete_cat_statue") when loaded
      swapModel(g, "cat_statue", 0.5, { surface: "stone", gloss: 0.15, snowCap: 1 });
      blob = [s.x, s.z, 0.38, 0.45];
      break;
    }
    case "bench": {
      // a garden bench in warm oak: four rounded seat slats, a backrest of three that leans back,
      // and two side frames whose back legs rise to carry it, with broad armrests
      const wood = k.c(...lin("#94704a"), 0.22, 0, { snowCap: 1, surface: "wood" });
      const L = 1.5;
      for (let i = 0; i < 4; i++) g.add(at(k.plank(L, 0.085, 0.034, wood, i), V(0, 0.45, -0.17 + i * 0.1)));
      for (let i = 0; i < 3; i++) {
        const b = k.plank(L - 0.04, 0.085, 0.03, wood, 7 + i);
        b.position.set(0, 0.6 + i * 0.12, -0.27 - i * 0.025);
        b.rotation.x = Math.PI / 2 - 0.2;
        g.add(b);
      }
      if (s.variant === "wooden") {
        // the painting's bench: all timber, square legs, flat arms and a back of upright slats
        const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
          m.position.set(x, y, z);
          m.rotation.x = rx;
          g.add(m);
        };
        for (const sx of [-L / 2 + 0.04, L / 2 - 0.04]) {
          box(0.07, 0.66, 0.07, sx, 0.33, 0.19);
          box(0.07, 0.98, 0.07, sx, 0.49, -0.24, -0.12);
          box(0.09, 0.04, 0.56, sx, 0.66, -0.02);
          box(0.05, 0.06, 0.46, sx, 0.4, -0.02);
        }
        box(L - 0.08, 0.07, 0.05, 0, 0.94, -0.33, -0.2);
        box(L - 0.08, 0.06, 0.04, 0, 0.56, -0.26, -0.2);
        for (let i = 0; i < 11; i++) box(0.06, 0.38, 0.025, -L / 2 + 0.16 + i * ((L - 0.32) / 10), 0.75, -0.295, -0.2);
        blob = [s.x, s.z, 0.85, 0.45];
        break;
      }
      // cast-iron ends: a front leg that curls into the armrest scroll, a back leg that rises
      // to carry the backrest, and a curl under the seat, all in dark wrought iron
      const iron = k.c(0.022, 0.021, 0.02, 0.7, 0, { snowCap: 1 });
      const spiral = (cx: number, cy: number, cz: number, r0: number, turns: number, dir: number, sx: number) => {
        const pts: THREE.Vector3[] = [];
        for (let t = 0; t <= 1.0001; t += 1 / 24) {
          const a = dir * t * turns * Math.PI * 2;
          const r = r0 * (1 - 0.75 * t);
          pts.push(V(sx, cy + Math.sin(a) * r, cz + Math.cos(a) * r));
        }
        return k.taperTube(pts, 0.014, 0.009, iron, 30, 6);
      };
      for (const sx of [-L / 2 + 0.03, L / 2 - 0.03]) {
        // front leg and arm in one sweep
        g.add(k.taperTube([V(sx, 0, 0.2), V(sx, 0.2, 0.18), V(sx, 0.42, 0.16), V(sx, 0.58, 0.15), V(sx, 0.66, 0.1), V(sx, 0.66, -0.12), V(sx, 0.7, -0.24)], 0.02, 0.016, iron, 30, 7));
        g.add(spiral(sx, 0.6, 0.14, 0.06, 0.85, 1, sx));
        // back leg and the stile behind the backrest
        g.add(k.taperTube([V(sx, 0, -0.22), V(sx, 0.2, -0.22), V(sx, 0.44, -0.22), V(sx, 0.7, -0.27), V(sx, 0.92, -0.33), V(sx, 0.98, -0.3)], 0.02, 0.015, iron, 30, 7));
        g.add(spiral(sx, 0.93, -0.27, 0.05, 0.8, -1, sx));
        // the curl under the seat and a low stretcher
        g.add(spiral(sx, 0.27, -0.02, 0.1, 0.9, 1, sx));
        g.add(k.taperTube([V(sx, 0.08, 0.19), V(sx, 0.1, -0.02), V(sx, 0.08, -0.22)], 0.012, 0.012, iron, 12, 6));
        // feet
        for (const fz of [0.2, -0.22]) g.add(at(k.cyl(0.03, 0.035, 0.02, iron, 8), V(sx, 0, fz)));
      }
      // seat rails carrying the slats
      for (const z of [0.12, -0.18]) g.add(k.taperTube([V(-L / 2 + 0.03, 0.42, z), V(L / 2 - 0.03, 0.42, z)], 0.012, 0.012, iron, 4, 6));
      blob = [s.x, s.z, 0.85, 0.45];
      break;
    }
  }
  // path lamps are part of the garden, not gifts, and stay life-size
  const sc = s.id.startsWith("path-lamp") ? 1 : giftScale(s.kind);
  if (sc !== 1) {
    g.scale.setScalar(sc);
    for (const l of lamps) {
      l.pos.sub(g.position).multiplyScalar(sc).add(g.position);
      l.rad *= sc;
    }
    if (blob) blob = [blob[0], blob[1], blob[2] * sc, blob[3]];
  }
  g.userData.kind = s.kind;
  // things on a post or a stick: the grass grows right up to them
  g.userData.post = s.kind === "porchlight" || s.kind === "chime" || s.kind === "pinwheel";
  // everything is bedded a few millimetres into the ground rather than sitting on top of it
  g.position.y = -0.008;
  mergeStatic(g, [...flames, ...moving]);
  return { group: g, lamps, flames, blob, update, sky };
}

// ------------------------------------------------------------------ resting places
export function buildCenterpiece(k: Kit, id: CenterpieceId, name: string, x: number, z: number, rot: number): Built {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const lamps: LampDef[] = [];
  const flames: THREE.Group[] = [];
  const r = new Rng(77);
  const stoneM = (c: number) => k.c(c, c * 1.02, c * 1.06, 0.3, 0, { snowCap: 1, surface: "stone" });
  let blob: Built["blob"] = [x, z, 0.7, 0.45];

  const carved = (w: number, h: number, ink = "#2c2621", bg = "#ffffff", light = "rgba(255,255,255,0.85)") => {
    const tex = k.nameTexture(name, { ink, bg, light });
    const m = k.mat(`name:${name}:${ink}:${bg}`, { color: "#ffffff", map: tex, gloss: 0.3, canopy: true });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    return p;
  };

  if (id === "headstone") {
    const w = 0.62,
      h = 0.95,
      d = 0.16;
    const sh = new THREE.Shape();
    sh.moveTo(-w, 0);
    sh.lineTo(-w, h - w);
    sh.absarc(0, h - w, w, Math.PI, 0, true);
    sh.lineTo(w, 0);
    sh.lineTo(-w, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d * 2, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 40 });
    geo.translate(0, 0, -d);
    // weathered granite: an uneven face and small chips along every edge
    const body = new THREE.Mesh(k.roughen(geo, { maxEdge: 0.028, amp: 0.006, chip: 0.014, freq: 9 }), stoneM(0.36));
    g.add(body);
    const base = new THREE.Mesh(k.roughen(new THREE.BoxGeometry(1.45, 0.12, 0.55, 12, 2, 6), { maxEdge: 0.035, amp: 0.008, chip: 0.018, freq: 7 }), stoneM(0.1));
    base.position.y = 0.06;
    g.add(base);
    // the name cut straight into the stone: only the letters are drawn, the stone shows round them
    const cutMask = k.nameTexture(name, { ink: "#ffffff", bg: "#000000", light: "#ffffff" });
    cutMask.colorSpace = THREE.NoColorSpace;
    const cutCol = k.nameTexture(name, { ink: "#2e2a26", bg: "#2e2a26", light: "rgba(235,235,230,0.85)" });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), k.mat(`cut:${name}`, { color: [1, 1, 1], map: cutCol, alphaMap: cutMask, gloss: 0.1, side: THREE.FrontSide, canopy: true }));
    plaque.position.set(0, h - 0.42, d + 0.045);
    g.add(plaque);
  } else if (id === "mound") {
    const mound = k.ball(0.75, k.c(...lin("#4f7a35"), 0.05, 0.3, { snowCap: 1 }), 1.2, 0.28, 0.9, 32);
    g.add(mound);
    const wood = k.c(...lin("#7a5233"), 0.15, 0, { snowCap: 1, surface: "wood" });
    g.add(at(k.box(0.05, 0.55, 0.05, wood), V(0.55, 0, 0.35)));
    const sign = new THREE.Group();
    sign.position.set(0.55, 0.5, 0.38);
    sign.rotation.z = 0.06;
    sign.add(at(k.box(0.5, 0.22, 0.03, wood), V(0, -0.11, 0)));
    const p = carved(0.46, 0.2, "#2a1a0e", "#c49a6c");
    p.position.set(0, 0, 0.017);
    sign.add(p);
    g.add(sign);
  } else if (id === "slate") {
    const moss = k.c(...lin("#3f5f2a"), 0.05, 0.3, { snowCap: 1 });
    g.add(k.ball(0.85, moss, 1, 0.08, 0.7, 28));
    const slate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.55), k.c(0.035, 0.038, 0.045, 0.6, 0, { snowCap: 1 }));
    slate.position.y = 0.06;
    slate.rotation.y = 0.05;
    g.add(slate);
    const p = carved(0.7, 0.35, "#e8e4dc", "#2a2d33", "rgba(0,0,0,0.6)");
    p.rotation.x = -Math.PI / 2;
    p.position.set(0, 0.087, 0);
    g.add(p);
    // ferns around the edge
    const fernM = k.c(...lin("#3d7a2e"), 0.08, 0.5, { flex: 1.4, side: THREE.DoubleSide });
    const fg = k.petalGeometry(0.08, 0.45, 0.5);
    for (let i = 0; i < 14; i++) {
      const a = r.range(0, Math.PI * 2);
      const f = new THREE.Mesh(fg, fernM);
      f.position.set(Math.cos(a) * 0.72, 0.02, Math.sin(a) * 0.5);
      f.rotation.set(0.9, -a + Math.PI / 2, 0);
      g.add(f);
    }
  } else if (id === "riverstone" || id === "stonebed" || id === "heart" || id === "pebble" || id === "flowerbed") {
    const soil = k.c(...lin("#4a3524"), 0.05, 0, { snowCap: 1 });
    const pts: THREE.Vector2[] = [];
    const N = 40;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      let px: number, pz: number;
      if (id === "heart") {
        const hx = 16 * Math.pow(Math.sin(t), 3),
          hz = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        px = hx * 0.045;
        pz = -hz * 0.045 + 0.05;
      } else if (id === "stonebed") {
        const c = Math.cos(t),
          s = Math.sin(t);
        const m = Math.max(Math.abs(c) / 0.55, Math.abs(s) / 0.95);
        px = c / m;
        pz = s / m;
      } else {
        px = Math.cos(t) * (id === "pebble" ? 0.55 : 0.6);
        pz = Math.sin(t) * (id === "pebble" ? 0.55 : 0.9);
      }
      pts.push(new THREE.Vector2(px, pz));
    }
    // the bed itself
    const shape = new THREE.Shape(pts);
    const bedGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
    bedGeo.rotateX(Math.PI / 2);
    bedGeo.translate(0, 0.1, 0);
    const fill = id === "flowerbed" || id === "heart" ? k.c(...lin("#3f6b2a"), 0.05, 0.3, { snowCap: 1 }) : id === "pebble" ? k.c(...lin("#4f7a35"), 0.05, 0.3) : soil;
    g.add(new THREE.Mesh(bedGeo, fill));
    // border
    const borderM = id === "pebble" ? k.c(0.62, 0.6, 0.56, 0.4) : id === "stonebed" ? stoneM(0.15) : stoneM(0.18);
    const count = id === "stonebed" ? 16 : id === "pebble" ? 60 : 30;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(p.x * 1.06, 0, p.y * 1.06)), true);
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt(i / count),
        tng = curve.getTangentAt(i / count);
      if (id === "stonebed") {
        const b = k.box(0.24, 0.12, 0.12, borderM);
        b.position.copy(p);
        b.rotation.y = Math.atan2(-tng.z, tng.x);
        g.add(b);
      } else {
        const sz = id === "pebble" ? r.range(0.025, 0.04) : r.range(0.05, 0.08);
        const st = k.ball(sz, borderM, r.range(1.1, 1.5), 0.6, 1, 10);
        st.position.copy(p).add(V(0, sz * 0.4, 0));
        st.rotation.y = r.range(0, 3);
        g.add(st);
      }
    }
    if (id === "flowerbed" || id === "heart") {
      const cols = [lin("#f7f3e8"), lin("#f2b6c6"), lin("#e8a0b4"), lin("#fff6d0")];
      for (let i = 0; i < 160; i++) {
        const t = r.next(),
          u = Math.sqrt(r.next()) * 0.9;
        const p = curve.getPointAt(t).multiplyScalar(u);
        const f = k.ball(0.022, k.c(...cols[i % 4], 0.05, 0.5, { flex: 1 }), 1, 0.5, 1, 8);
        f.position.set(p.x, 0.17 + r.range(0, 0.03), p.z);
        g.add(f);
      }
    }
    if (id === "pebble") {
      const iron = k.c(0.03, 0.028, 0.026, 0.6);
      g.add(k.cyl(0.06, 0.07, 0.03, iron, 6, 0.17));
      g.add(k.cyl(0.05, 0.05, 0.12, k.glowMat("pebble", [5, 3, 1.2]), 6, 0.2));
      g.add(k.cyl(0.015, 0.07, 0.05, iron, 6, 0.32));
      lamps.push({ pos: V(x, 0.28, z), color: new THREE.Color(1, 0.62, 0.24).multiplyScalar(0.35), rad: 0.25 });
    }
    if (id === "riverstone" || id === "stonebed") {
      const mound = k.ball(0.55, soil, id === "stonebed" ? 0.9 : 1, 0.25, id === "stonebed" ? 1.6 : 1.5, 24);
      mound.position.y = 0.1;
      g.add(mound);
      // a few small plants on the bed
      const pm = k.c(...GREEN, 0.05, 0.4, { flex: 1.2, side: THREE.DoubleSide });
      for (let i = 0; i < 9; i++) {
        const f = new THREE.Mesh(k.petalGeometry(0.06, 0.12, 0.5), pm);
        f.position.set(r.range(-0.3, 0.3), 0.18, r.range(-0.5, 0.5));
        f.rotation.set(0.6, r.range(0, 6), 0);
        g.add(f);
      }
    }
    blob = [x, z, 0.9, 0.4];
  }
  mergeStatic(g, flames);
  return { group: g, lamps, flames, blob };
}

export const FACING: Record<"left" | "front" | "right", number> = { left: 0.45, front: 0, right: -0.45 };
