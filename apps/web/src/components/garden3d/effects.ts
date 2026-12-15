import * as THREE from "three";
import { Kit } from "./kit";
import { U } from "./materials";
import { Rng, lin } from "./util";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Butterflies by day: each follows its own looping path, wings beating, resting now and then. */
export class Butterflies {
  group = new THREE.Group();
  private items: { pivot: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; home: THREE.Vector3; seed: number; radius: number }[] = [];
  constructor(k: Kit) {
    // a forewing and a rounder hindwing in one outline, with UVs over its bounds for the pattern
    const wing = new THREE.Shape();
    wing.moveTo(0, 0.004);
    wing.bezierCurveTo(0.012, 0.03, 0.045, 0.06, 0.07, 0.052);
    wing.bezierCurveTo(0.078, 0.04, 0.07, 0.02, 0.05, 0.008);
    wing.bezierCurveTo(0.062, -0.002, 0.06, -0.03, 0.04, -0.042);
    wing.bezierCurveTo(0.025, -0.05, 0.008, -0.03, 0, -0.006);
    const geo = new THREE.ShapeGeometry(wing, 14);
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const pa = geo.getAttribute("position") as THREE.BufferAttribute;
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pa.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
    this.wingGeo = geo;
    this.wingTex = wingTexture();
    this.k = k;
  }
  private wingGeo: THREE.ShapeGeometry;
  private wingTex: THREE.Texture;
  private k: Kit;
  set(homes: { x: number; z: number; count: number }[], ambient: number) {
    this.group.clear();
    this.items = [];
    const cols = ["#ff9a1f", "#4fa8ff", "#ffe23a", "#ff5f7e", "#f7f3ea", "#b46bff"];
    const all = [...homes];
    if (ambient > 0) all.push({ x: 0, z: 2.2, count: ambient });
    let n = 0;
    for (const h of all)
      for (let i = 0; i < h.count; i++, n++) {
        const c = lin(cols[n % cols.length]);
        // a touch of self-light so the wings still read against the lawn in shade
        const m = this.k.c(...c, 0.15, 0.8, { canopy: false, side: THREE.DoubleSide, emissive: [c[0] * 0.12, c[1] * 0.12, c[2] * 0.12], map: this.wingTex });
        const pivot = new THREE.Group();
        const l = new THREE.Mesh(this.wingGeo, m),
          r = new THREE.Mesh(this.wingGeo, m);
        r.scale.x = -1;
        pivot.add(l, r);
        // a slender body along the line of flight
        pivot.add(this.k.ball(0.005, this.k.c(0.02, 0.018, 0.016, 0.2, 0, { canopy: false }), 1, 1, 4.2, 8));
        pivot.scale.setScalar(1.8);
        this.group.add(pivot);
        this.items.push({ pivot, l, r, home: V(h.x, 0, h.z), seed: n * 7.3 + 1, radius: h.count > 2 ? 2.2 : 0.8 });
      }
  }
  update(t: number) {
    for (const b of this.items) {
      const s = b.seed;
      const a = t * (0.18 + 0.05 * Math.sin(s)) + s;
      const x = b.home.x + Math.sin(a) * b.radius + Math.sin(a * 2.3 + s) * 0.4;
      const z = b.home.z + Math.cos(a * 0.8) * b.radius * 0.7 + Math.cos(a * 1.7) * 0.3;
      const y = 1.0 + 0.4 * Math.sin(a * 1.9 + s) + 0.15 * Math.sin(t * 3.1 + s);
      const prev = b.pivot.position.clone();
      b.pivot.position.set(x, y, z);
      const dir = b.pivot.position.clone().sub(prev);
      if (dir.lengthSq() > 1e-8) b.pivot.rotation.y = Math.atan2(dir.x, dir.z);
      const flap = Math.sin(t * 14 + s * 3) * 0.9 + 0.2;
      b.l.rotation.z = Math.PI / 2 - 0.2 + flap * 0.8;
      b.r.rotation.z = -Math.PI / 2 + 0.2 - flap * 0.8;
      b.l.rotation.x = b.r.rotation.x = -Math.PI / 2;
    }
  }
}

/** Wing pattern, multiplied over the wing colour: dark veins, a dark margin with pale spots. */
function wingTexture() {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, S, S);
  // veins fanning from the body (left edge, middle)
  g.strokeStyle = "rgba(30,20,15,0.55)";
  g.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) {
    const a = -1.2 + i * 0.3;
    g.beginPath();
    g.moveTo(2, S * 0.55);
    g.quadraticCurveTo(S * 0.4 * Math.cos(a), S * 0.55 - S * 0.4 * Math.sin(a), S * Math.cos(a) * 1.1, S * 0.55 - S * 0.75 * Math.sin(a));
    g.stroke();
  }
  // dark margin
  const gr = g.createRadialGradient(4, S * 0.55, S * 0.55, 4, S * 0.55, S * 0.95);
  gr.addColorStop(0, "rgba(20,14,10,0)");
  gr.addColorStop(0.35, "rgba(20,14,10,0.85)");
  gr.addColorStop(1, "rgba(20,14,10,0.95)");
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // pale spots in the margin
  g.fillStyle = "rgba(255,250,235,0.9)";
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.32;
    g.beginPath();
    g.arc(4 + Math.cos(a) * S * 0.78, S * 0.55 - Math.sin(a) * S * 0.62, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fireflies at dusk and night: points that wander and blink, drawn additively. */
export class Fireflies {
  points: THREE.Points;
  private n: number;
  private seeds: Float32Array;
  constructor(n: number, k: Kit) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aBlink", new THREE.BufferAttribute(new Float32Array(n), 1));
    this.seeds = new Float32Array(n * 4);
    const r = new Rng(4242);
    for (let i = 0; i < n; i++) this.seeds.set([r.range(-7, 7), r.range(0.3, 2.2), r.range(-4, 7), r.range(0, 6.28)], i * 4);
    const m = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: k.halo }, uAmount: { value: 0 }, uScale: { value: 300 } },
      vertexShader: `attribute float aBlink; varying float vB; uniform float uScale; void main(){ vB = aBlink; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = uScale * .06 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uAmount; varying float vB; void main(){ float a = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(vec3(2.2, 2.6, .9) * a * vB * uAmount, 1.); }`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
  }
  update(t: number, amount: number, pxScale: number) {
    const m = this.points.material as THREE.ShaderMaterial;
    m.uniforms.uAmount.value = amount;
    m.uniforms.uScale.value = pxScale;
    this.points.visible = amount > 0.01;
    if (!this.points.visible) return;
    const pos = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const bl = this.points.geometry.attributes.aBlink as THREE.BufferAttribute;
    for (let i = 0; i < this.n; i++) {
      const [x, y, z, ph] = this.seeds.subarray(i * 4, i * 4 + 4);
      const sp = 0.3 + (ph % 0.4);
      pos.setXYZ(i, x + Math.sin(t * sp + ph) * 0.5, y + Math.sin(t * sp * 1.3 + ph * 2) * 0.2, z + Math.cos(t * sp * 0.8 + ph) * 0.4);
      const b = 0.5 + 0.5 * Math.sin(t * (0.8 + (ph % 0.8)) + ph);
      bl.setX(i, Math.max(0, (b - 0.2) / 0.7));
    }
    pos.needsUpdate = true;
    bl.needsUpdate = true;
  }
}

/** Rain as falling streaks, or snow as slow drifting flakes, in a box that follows the camera. */
export class Weather {
  lines: THREE.LineSegments;
  flakes: THREE.Points;
  private n: number;
  private seeds: Float32Array;
  constructor(n: number, k: Kit) {
    this.n = n;
    const r = new Rng(6149);
    this.seeds = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) this.seeds.set([r.range(-12, 12), r.range(0, 11), r.range(-12, 12), r.range(4.2, 9)], i * 4);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.lines = new THREE.LineSegments(
      lg,
      new THREE.LineBasicMaterial({ color: new THREE.Color(0.5, 0.58, 0.7), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    this.lines.frustumCulled = false;
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.flakes = new THREE.Points(
      fg,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.035, map: k.halo, transparent: true, depthWrite: false, opacity: 0.85, sizeAttenuation: true }),
    );
    this.flakes.frustumCulled = false;
  }
  update(t: number, center: THREE.Vector3, rain: number, snow: number) {
    this.lines.visible = rain > 0.01;
    this.flakes.visible = snow > 0.01;
    const count = Math.floor(this.n * Math.max(rain, snow));
    const wind = U.uWind.value;
    const wd = U.uWindDir.value;
    if (this.lines.visible) {
      const p = this.lines.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.n; i++) {
        if (i >= count) {
          p.setXYZ(i * 2, 0, -50, 0);
          p.setXYZ(i * 2 + 1, 0, -50, 0);
          continue;
        }
        const [x, y0, z, v] = this.seeds.subarray(i * 4, i * 4 + 4);
        const y = ((((y0 - t * v) % 11) + 11) % 11);
        const X = center.x + x + wd.x * wind * (y * 0.15),
          Z = center.z + z + wd.y * wind * (y * 0.15);
        p.setXYZ(i * 2, X, y, Z);
        p.setXYZ(i * 2 + 1, X - wd.x * wind * 0.05, y - v * 0.03, Z - wd.y * wind * 0.05);
      }
      p.needsUpdate = true;
      (this.lines.material as THREE.LineBasicMaterial).opacity = 0.28 * rain;
    }
    if (this.flakes.visible) {
      const p = this.flakes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.n; i++) {
        if (i >= count) {
          p.setXYZ(i, 0, -50, 0);
          continue;
        }
        const [x, y0, z, v] = this.seeds.subarray(i * 4, i * 4 + 4);
        const y = ((((y0 - t * v * 0.12) % 11) + 11) % 11);
        p.setXYZ(i, center.x + x + Math.sin(t * 0.7 + v * 3) * 0.4 + wd.x * wind * y * 0.3, y, center.z + z + Math.cos(t * 0.5 + v) * 0.4);
      }
      p.needsUpdate = true;
    }
  }
}

/** Paper sky lanterns released from the garden, drifting high on the wind above the oak. */
export class SkyLanterns {
  group = new THREE.Group();
  private items: { g: THREE.Group; seed: number; origin: THREE.Vector3 }[] = [];
  private k: Kit;
  constructor(k: Kit) {
    this.k = k;
  }
  set(origins: { x: number; z: number }[]) {
    this.group.clear();
    this.items = [];
    origins.forEach((o, i) => {
      const g = new THREE.Group();
      const paper = this.k.glowMat("skylantern", [3.2, 1.5, 0.45]);
      const body = this.k.lathe([[0.0, 0], [0.16, 0.02], [0.22, 0.25], [0.2, 0.45], [0.0, 0.47]], paper, 16);
      g.add(body);
      const sm = new THREE.SpriteMaterial({ map: this.k.halo, color: new THREE.Color(1, 0.6, 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6, fog: false });
      const s = new THREE.Sprite(sm);
      s.scale.setScalar(1.6);
      s.position.y = 0.22;
      g.add(s);
      this.group.add(g);
      this.items.push({ g, seed: i * 13.1 + 2, origin: V(o.x, 0, o.z) });
    });
  }
  update(t: number) {
    for (const l of this.items) {
      const s = l.seed,
        wd = U.uWindDir.value,
        w = U.uWind.value;
      const a = t * 0.05 + s;
      l.g.position.set(
        l.origin.x * 0.3 + Math.sin(a) * 4 + wd.x * w * 2 * Math.sin(t * 0.07 + s),
        8.5 + 1.8 * Math.sin(a * 0.7 + s) + 0.3 * Math.sin(t * 0.9 + s),
        -4 + Math.cos(a * 0.8) * 3 + wd.y * w * 2,
      );
      l.g.rotation.z = Math.sin(t * 0.8 + s) * 0.08 * (0.5 + w);
      l.g.rotation.x = Math.cos(t * 0.6 + s) * 0.06 * (0.5 + w);
    }
  }
  positions() {
    return this.items.map((l) => l.g.position);
  }
}

/** Soft warm lights for other visitors who are in the garden at the same moment. */
export class Presence {
  group = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  private k: Kit;
  constructor(k: Kit) {
    this.k = k;
  }
  set(n: number) {
    n = Math.min(8, Math.max(0, n));
    while (this.sprites.length < n) {
      const sm = new THREE.SpriteMaterial({ map: this.k.halo, color: new THREE.Color(1, 0.85, 0.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8, fog: false });
      const s = new THREE.Sprite(sm);
      s.scale.setScalar(0.5);
      this.sprites.push(s);
      this.group.add(s);
    }
    this.sprites.forEach((s, i) => (s.visible = i < n));
  }
  update(t: number) {
    this.sprites.forEach((s, i) => {
      if (!s.visible) return;
      const u = t * (0.035 + 0.01 * (i % 3)) + i * 1.7;
      s.position.set(Math.sin(u) * 3.6 + Math.sin(u * 2.3 + i) * 0.8, 0.8 + Math.sin(t * 1.1 + i * 2) * 0.12, 1.2 + Math.cos(u * 0.8 + i) * 1.8);
      (s.material as THREE.SpriteMaterial).opacity = 0.55 + 0.3 * Math.sin(t * 0.8 + i);
    });
  }
}

/** Birthday string lights hung through the lower crown on a catenary, swaying with the wind. */
export class StringLights {
  group = new THREE.Group();
  private bulbs: { s: THREE.Sprite; b: THREE.Mesh; base: THREE.Vector3; ph: number }[] = [];
  lampPoints: THREE.Vector3[] = [];
  constructor(k: Kit, tree: THREE.Vector3) {
    const BULB = [lin("#ffd27a"), lin("#ff9e7a"), lin("#fff2b8"), lin("#a9e2ff"), lin("#ffb3d1")];
    const spans: [THREE.Vector3, THREE.Vector3, number][] = [
      [V(-4.2, 4.6, tree.z + 2.4), V(3.8, 4.4, tree.z + 2.8), 1.1],
      [V(-3.2, 3.6, tree.z + 3.6), V(3.4, 3.8, tree.z + 3.2), 0.8],
      [V(-2.4, 5.2, tree.z + 1.2), V(2.6, 5.0, tree.z + 1.6), 0.7],
    ];
    const wireM = new THREE.LineBasicMaterial({ color: new THREE.Color(0.02, 0.018, 0.015) });
    spans.forEach(([a, b, sag], si) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const p = a.clone().lerp(b, u);
        p.y -= sag * 4 * u * (1 - u);
        pts.push(p);
        if (i % 2 === 1) {
          const c = BULB[(i + si * 2) % BULB.length];
          const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), k.glowMat("bulb" + c.join(), [c[0] * 6, c[1] * 6, c[2] * 6]));
          b2.position.copy(p);
          const sm = new THREE.SpriteMaterial({ map: k.halo, color: new THREE.Color(c[0] * 1.5 + 0.3, c[1] * 1.5 + 0.3, c[2] * 1.5 + 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6, fog: false });
          const s = new THREE.Sprite(sm);
          s.scale.setScalar(0.45);
          s.position.copy(p);
          this.group.add(b2, s);
          this.bulbs.push({ s, b: b2, base: p.clone(), ph: i * 1.7 + si });
        }
      }
      this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
      this.lampPoints.push(a.clone().lerp(b, 0.5).add(V(0, -sag, 0)));
    });
  }
  update(t: number, night: number) {
    const w = U.uWind.value;
    for (const b of this.bulbs) {
      const sway = Math.sin(t * 1.1 + b.base.x * 0.3) * 0.05 * w;
      b.s.position.set(b.base.x, b.base.y + sway * 0.5, b.base.z + sway);
      b.b.position.copy(b.s.position);
      (b.s.material as THREE.SpriteMaterial).opacity = (0.35 + 0.3 * night) * (0.75 + 0.25 * Math.sin(t * 2 + b.ph));
    }
  }
}
