import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { n2, Rng } from "./util";

const n3 = (x: number, y: number, z: number) => (n2(x + y * 0.71, z) + n2(y + z * 0.37 + 17, x - 5)) * 0.5;
import { glow, haloTexture, lit, type LitOpts } from "./materials";

/** Building blocks for modelling in code: cached materials and a few shape helpers.
 *  All sizes are in metres; every helper puts its base on y = 0 unless it says otherwise. */
export class Kit {
  private mats = new Map<string, THREE.Material>();
  halo = haloTexture();

  mat(key: string, o: LitOpts) {
    let m = this.mats.get(key);
    if (!m) {
      m = lit(o);
      this.mats.set(key, m);
    }
    return m;
  }
  /** a lit material from a linear colour */
  c(r: number, g: number, b: number, gloss = 0, trans = 0, extra: Partial<LitOpts> = {}) {
    // a surface unless told otherwise: plants and petals stay smooth (their own shading does the
    // work), shiny dark things are metal, and everything else gets a hand-made roughness
    const surf =
      extra.surface ??
      ((extra.flex ?? 0) > 0 || extra.side === THREE.DoubleSide || extra.map || extra.emissive ? "none" : gloss >= 0.55 && r + g + b < 1.8 ? "metal" : "rough");
    return this.mat(`${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)},${gloss},${trans},${(extra.canopy ?? true) ? 1 : 0},${extra.flex ?? 0},${extra.side ?? 0},${extra.emissive?.join("/") ?? ""},${extra.vertexColors ? 1 : 0},${extra.map ? extra.map.uuid : ""},${surf}`, {
      color: [r, g, b],
      gloss,
      trans,
      canopy: extra.canopy ?? true,
      flex: extra.flex,
      side: extra.side,
      snowCap: extra.snowCap,
      emissive: extra.emissive,
      vertexColors: extra.vertexColors,
      map: extra.map,
      surface: surf,
    });
  }
  glowMat(key: string, c: [number, number, number]) {
    let m = this.mats.get("glow:" + key);
    if (!m) {
      m = glow(c);
      this.mats.set("glow:" + key, m);
    }
    return m;
  }

  mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    return o;
  }
  cyl(rTop: number, rBot: number, h: number, m: THREE.Material, seg = 16, y = 0) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    g.translate(0, h / 2 + y, 0);
    return new THREE.Mesh(g, m);
  }
  ball(r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1, seg = 16) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1));
    g.scale(sx, sy, sz);
    return new THREE.Mesh(g, m);
  }
  box(w: number, h: number, d: number, m: THREE.Material, y = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2 + y, 0);
    return new THREE.Mesh(g, m);
  }
  lathe(pts: [number, number][], m: THREE.Material, seg = 24) {
    return new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);
  }
  tube(points: THREE.Vector3[], r: number, m: THREE.Material, seg = 24, radial = 6) {
    const curve = new THREE.CatmullRomCurve3(points);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), m);
  }
  /** A flame with its halo. Returned so the scene can make it flicker. */
  flame(h: number, color: [number, number, number] = [9, 4.2, 1.1]) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(h * 0.28, 10, 8), this.glowMat(color.join(), color));
    core.scale.set(1, 2.1, 1);
    core.position.y = h * 0.55;
    g.add(core);
    const sm = new THREE.SpriteMaterial({ map: this.halo, color: new THREE.Color(1, 0.62, 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false });
    const s = new THREE.Sprite(sm);
    s.scale.setScalar(h * 6);
    s.position.y = h * 0.55;
    g.add(s);
    g.userData.flame = { core, halo: s, base: h };
    return g;
  }

  /**
   * Weathers a hard shape: subdivides it finely, then pushes every point in or out a little by
   * noise, and bites chips out of the bevelled edges, so a carved stone stops looking moulded.
   */
  roughen(geo: THREE.BufferGeometry, o: { maxEdge?: number; amp: number; chip: number; freq: number }) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (o.maxEdge) g = new TessellateModifier(o.maxEdge, 8).modify(g);
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    g = mergeVertices(g, 1e-4);
    g.computeVertexNormals();
    const p = g.attributes.position as THREE.BufferAttribute,
      nr = g.attributes.normal as THREE.BufferAttribute;
    const f = o.freq;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const nx = nr.getX(i),
        ny = nr.getY(i),
        nz = nr.getZ(i);
      // how far this point is from lying on a flat face: high on edges and corners
      const edge = 1 - Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
      const bump = (n3(x * f, y * f, z * f) - 0.5) * o.amp + (n3(x * f * 3.1, y * f * 3.1, z * f * 3.1) - 0.5) * o.amp * 0.4;
      const bite = o.chip * Math.max(0, Math.min(1, (edge - 0.08) / 0.2)) * Math.max(0, Math.min(1, (n3(x * f * 0.6 + 9, y * f * 0.6, z * f * 0.6) - 0.45) / 0.25));
      const d = bump - bite;
      p.setXYZ(i, x + nx * d, y + ny * d, z + nz * d);
    }
    g.computeVertexNormals();
    return g;
  }

  /** A plank with rounded arrises, its UVs in metres along and across the grain. */
  plank(len: number, w: number, h: number, m: THREE.Material, seed = 0) {
    const g = new RoundedBoxGeometry(len, h, w, 2, Math.min(h, w) * 0.28);
    const p = g.attributes.position as THREE.BufferAttribute,
      uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + seed * 3.1, p.getY(i) + p.getZ(i) + seed * 0.37);
    return new THREE.Mesh(g, m);
  }

  /**
   * A real leaf rather than a flat card: an outline (ovate, or heart-shaped at the base), small
   * teeth along the edge, folded up along the midrib, curling back toward the tip, with a pale
   * midrib and darker margins in its vertex colours. It runs along +y, its face toward +z.
   */
  leafGeometry(w: number, l: number, o: { fold?: number; curl?: number; serr?: number; teeth?: number; heart?: boolean; twist?: number; tipTone?: number } = {}) {
    const fold = o.fold ?? 0.25,
      curl = o.curl ?? 0.25,
      serr = o.serr ?? 0,
      teeth = o.teeth ?? 9,
      twist = o.twist ?? 0;
    const g = new THREE.PlaneGeometry(1, 1, 6, 12);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        t = p.getY(i) + 0.5; // 0 at the stalk, 1 at the tip
      const ax = Math.abs(x) * 2; // 0 on the midrib, 1 at the margin
      let env = o.heart ? Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.95 + 0.05), 0.62)) * (1 + 0.45 * (1 - t) * (1 - t)) : Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.94 + 0.06), 0.75));
      if (serr > 0) env *= 1 - serr * ax * Math.pow(Math.abs(Math.sin(t * Math.PI * teeth)), 3);
      const X = x * w * env;
      let Y = t * l;
      // the two lobes of a heart-shaped base reach back past the stalk
      if (o.heart) Y -= 0.12 * l * ax * Math.pow(1 - t, 3);
      const Z = fold * Math.abs(X) - curl * l * t * t + 0.02 * l * Math.sin(t * Math.PI);
      const c = Math.cos(twist * t),
        s = Math.sin(twist * t);
      p.setXYZ(i, X * c - Z * s, Y, X * s + Z * c);
      const rib = Math.exp(-ax * ax * 120) * 0.28;
      const k = (0.78 + 0.22 * (1 - ax)) * (1 + rib) * (1 + (o.tipTone ?? 0.08) * t);
      col.push(k, k * (1 + rib * 0.15), k * 0.92);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  /** A stem or branch that thins from r0 at its base to r1 at its tip. */
  taperTube(points: THREE.Vector3[], r0: number, r1: number, m: THREE.Material, seg = 16, radial = 7) {
    const curve = new THREE.CatmullRomCurve3(points);
    const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
    const p = g.attributes.position as THREE.BufferAttribute;
    const c = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const r = r0 + (r1 - r0) * (i / seg);
      for (let j = 0; j <= radial; j++) {
        const vi = i * (radial + 1) + j;
        p.setXYZ(vi, c.x + (p.getX(vi) - c.x) * r, c.y + (p.getY(vi) - c.y) * r, c.z + (p.getZ(vi) - c.z) * r);
      }
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, m);
  }

  private seeds?: THREE.CanvasTexture;
  /** The face of a sunflower: florets in a golden-angle spiral, darker toward the centre. */
  sunflowerDisc() {
    if (this.seeds) return this.seeds;
    const S = 512;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2a1608";
    g.fillRect(0, 0, S, S);
    const r = new Rng(17);
    const n = 1400;
    const R = S * 0.5;
    for (let i = 0; i < n; i++) {
      const f = Math.sqrt(i / n);
      const a = i * 2.39996323;
      const x = S / 2 + Math.cos(a) * f * R,
        y = S / 2 + Math.sin(a) * f * R;
      const size = 2.2 + 4.2 * f;
      // green-brown in the heart, dark chocolate in the middle, an orange ring of open florets outside
      const col = f < 0.22 ? `hsl(${60 + r.range(-8, 8)}, 35%, ${18 + r.range(0, 8)}%)` : f < 0.86 ? `hsl(${24 + r.range(-6, 6)}, 60%, ${9 + r.range(0, 9)}%)` : `hsl(${30 + r.range(-6, 6)}, 80%, ${24 + r.range(0, 12)}%)`;
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, size, size * 0.8, a, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,220,160,0.12)";
      g.beginPath();
      g.arc(x - size * 0.25, y - size * 0.25, size * 0.35, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.seeds = t;
    return t;
  }

  /** A curved petal: width w, length l, cupped by `cup`, opening outward by `open` (0 closed, 1 flat). */
  petalGeometry(w: number, l: number, cup = 0.3) {
    const g = new THREE.PlaneGeometry(w, l, 5, 6);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i) + l / 2;
      // taper to a rounded tip and cup across the width
      const t = y / l;
      const taper = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) * 0.9 + 0.1;
      p.setXYZ(i, x * taper, y, cup * (x * x) / (w * w) * l - 0.15 * l * t * t);
    }
    g.computeVertexNormals();
    return g;
  }

  /** Text cut into a plaque, drawn to a texture used as a darkening map. */
  nameTexture(name: string, opts: { w?: number; h?: number; ink?: string; bg?: string; font?: string; light?: string } = {}) {
    const W = opts.w ?? 1024,
      H = opts.h ?? 512;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    g.fillStyle = opts.bg ?? "#ffffff";
    g.fillRect(0, 0, W, H);
    const text = name.trim() || "Forever loved";
    let size = H * 0.36;
    g.font = `600 ${size}px ${opts.font ?? "Georgia, 'Times New Roman', serif"}`;
    while (g.measureText(text).width > W * 0.84 && size > 20) {
      size -= 4;
      g.font = `600 ${size}px ${opts.font ?? "Georgia, 'Times New Roman', serif"}`;
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    // a pale lower lip catches light, the cut itself is dark
    g.fillStyle = opts.light ?? "rgba(255,255,255,0.9)";
    g.fillText(text, W / 2, H / 2 + size * 0.04);
    g.fillStyle = opts.ink ?? "#3a3530";
    g.fillText(text, W / 2, H / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
}
