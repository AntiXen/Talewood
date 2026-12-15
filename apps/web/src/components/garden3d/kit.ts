import * as THREE from "three";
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
    return this.mat(`${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)},${gloss},${trans},${(extra.canopy ?? true) ? 1 : 0},${extra.flex ?? 0},${extra.side ?? 0},${extra.emissive?.join("/") ?? ""}`, {
      color: [r, g, b],
      gloss,
      trans,
      canopy: extra.canopy ?? true,
      flex: extra.flex,
      side: extra.side,
      snowCap: extra.snowCap,
      emissive: extra.emissive,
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

  /** A curved petal: width w, length l, cupped by `cup`, opening outward by `open` (0 closed, 1 flat). */
  petalGeometry(w: number, l: number, cup = 0.3) {
    const g = new THREE.PlaneGeometry(w, l, 3, 4);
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
