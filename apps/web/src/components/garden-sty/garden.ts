import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildWorld, CP, TRUNK, type WorldHandles } from "./world";
import { buildStyGift, flameMaterial, lightPool, poolMaterial, type BuiltGift, type StyGift } from "./gifts";
import type { FlowerVariant, GiftKind, Season } from "@/content/gifts";

// The stylized memorial garden: a low-poly scene built entirely in code (no model downloads),
// so it opens fast. Everything static is merged into one vertex-coloured mesh.

export type StyMood = "day" | "golden" | "dusk" | "night";
export type StyQuality = "high" | "low";

const SEASONS: Record<Season, [number, number, number, number]> = { spring: [1, 0, 0, 0], summer: [0, 1, 0, 0], autumn: [0, 0, 1, 0], winter: [0, 0, 0, 1] };

/** Where a gift may stand: the lawn round the bed, not inside the raised bed or past the fence. */
export function canPlace(x: number, z: number) {
  if (Math.abs(x) > 7.5 || z < -7.4 || z > 7) return false;
  const ex = (x - TRUNK.x) / 3.45,
    ez = (z - TRUNK.z) / 2.4;
  if (ex * ex + ez * ez < 1) return false;
  if (Math.hypot(x - CP.x, z - (CP.z - 0.05)) < 0.42) return false;
  return true;
}

// Season colours are worked out in the shader from each face's own colour: leafy greens turn
// fresh in spring, orange and red in autumn, and in winter snow settles on everything facing up.
function seasonize(mat: THREE.Material, season: { value: THREE.Vector4 }, ground: boolean) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSeason = season;
    sh.uniforms.uGround = { value: ground ? 1 : 0 };
    sh.vertexShader = "varying vec3 vWPos;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.)).xyz;");
    sh.fragmentShader =
      "varying vec3 vWPos; uniform vec4 uSeason; uniform float uGround;\n" +
      sh.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 wn = normalize((vec4(normal, 0.) * viewMatrix).xyz);
          vec3 c = diffuseColor.rgb;
          float hsh = fract(sin(dot(floor(vWPos * 2.3), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float green = step(c.r * 1.12, c.g) * step(c.b * 1.25, c.g);
          float leafy = max(green * step(c.b / max(c.g, 1e-3), .3), uGround);
          float pink = step(c.g * 1.08, c.r) * step(c.g * .8, c.b) * step(.3, c.b);
          float lum = dot(c, vec3(.3, .59, .11));
          vec3 sp = mix(c, c * vec3(1.12, 1.25, .7) + vec3(.015, .03, 0.), leafy * (uGround > .5 ? .7 : 1.));
          sp = mix(sp, sp * vec3(1.08, 1.02, 1.04) + vec3(.03, .0, .01), pink);
          vec3 au = mix(vec3(.85, .22, .02), vec3(.9, .5, .04), hsh);
          au = mix(au, vec3(.55, .06, .03), step(.82, hsh));
          au *= clamp(lum * 4.5, .35, 1.3);
          vec3 aut = mix(c, au, leafy * (uGround > .5 ? .3 : .92));
          aut = mix(aut, au, pink * .5);
          float snow = smoothstep(.3, .7, wn.y);
          vec3 wb = mix(c, vec3(lum) * vec3(.9, .88, .86), .6 * max(leafy, pink));
          vec3 wi = mix(wb, vec3(.86, .9, .97), max(snow * .92, uGround * .95));
          diffuseColor.rgb = c * uSeason.y + sp * uSeason.x + aut * uSeason.z + wi * uSeason.w;
        }`,
      );
  };
  mat.needsUpdate = true;
}

type MoodSpec = {
  top: [number, number, number];
  hor: [number, number, number];
  glow: [number, number, number];
  sunDir: [number, number, number];
  disc: number;
  sun: number;
  sunI: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiI: number;
  fog: number;
  exposure: number;
  lamp: number;
  cloud: [number, number, number];
  stars: number;
  bloom: number;
  water: number;
  warm: number;
};

const MOODS: Record<StyMood, MoodSpec> = {
  day: { top: [0.18, 0.45, 0.86], hor: [0.78, 0.88, 0.95], glow: [1, 0.93, 0.78], sunDir: [0.75, 0.32, -0.55], disc: 14, sun: 0xffe0b0, sunI: 3.3, sunPos: [15, 9, 3], hemiSky: 0xcfe0ff, hemiGround: 0x8a9a4c, hemiI: 1.3, fog: 0xcfdde4, exposure: 1.05, lamp: 1, cloud: [1.05, 1.05, 1.06], stars: 0, bloom: 0.35, warm: 0.6, water: 0.95 },
  golden: { top: [0.28, 0.46, 0.8], hor: [1.0, 0.8, 0.6], glow: [1, 0.78, 0.5], sunDir: [0.8, 0.12, -0.55], disc: 10, sun: 0xffb46a, sunI: 3.0, sunPos: [16, 5, 2], hemiSky: 0xffe2c4, hemiGround: 0x7a7a3c, hemiI: 1.05, fog: 0xe6d0b6, exposure: 1.0, lamp: 1.5, cloud: [1.1, 0.95, 0.84], stars: 0, bloom: 0.42, warm: 0.7, water: 0.9 },
  dusk: { top: [0.12, 0.14, 0.36], hor: [0.96, 0.56, 0.42], glow: [1, 0.55, 0.35], sunDir: [0.8, 0.03, -0.55], disc: 8, sun: 0xff8050, sunI: 1.3, sunPos: [16, 3, 2], hemiSky: 0x9a90c8, hemiGround: 0x3a4030, hemiI: 0.6, fog: 0x8c7c90, exposure: 0.98, lamp: 1.8, cloud: [0.95, 0.68, 0.62], stars: 0.25, bloom: 0.6, warm: 0.45, water: 0.5 },
  night: { top: [0.012, 0.02, 0.07], hor: [0.06, 0.09, 0.18], glow: [0.55, 0.65, 0.95], sunDir: [-0.45, 0.5, -0.75], disc: 220, sun: 0x9db4ff, sunI: 0.6, sunPos: [-10, 14, -6], hemiSky: 0x4a5a88, hemiGround: 0x141c14, hemiI: 0.6, fog: 0x0e1424, exposure: 1.0, lamp: 2.3, cloud: [0.16, 0.2, 0.28], stars: 1, bloom: 0.55, warm: 0.15, water: 0.24 },
};

const HOME_POS = new THREE.Vector3(0, 1.72, 6.7);
const HOME_TARGET = new THREE.Vector3(0, 1.8, -3.6);

export class StylizedGarden {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly stats = { pr: 1, tris: 0 };
  onContextLost?: () => void;

  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private moving = 0;
  private slow = 0;
  private frame = 0;
  private fpsT = 0;
  private fpsN = 0;
  private sun = new THREE.DirectionalLight(0xffd9a6, 3.3);
  private hemi = new THREE.HemisphereLight(0xcfe0ff, 0x8a9a4c, 1.3);
  private skyU = {
    top: { value: new THREE.Color() },
    hor: { value: new THREE.Color() },
    glow: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3() },
    disc: { value: 14 },
    stars: { value: 0 },
  };
  private H: WorldHandles = {
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.6) }),
    win: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.6) }),
    cloud: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1.05, 1.06), fog: false }),
    lamps: [],
    pool: lightPool,
    water: null,
    fall: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.95, 0.95), transparent: true, opacity: 0.94 }),
  };
  private carveCanvas = document.createElement("canvas");
  private carveTex: THREE.CanvasTexture;
  private raf = 0;
  private seasonU = { value: new THREE.Vector4(0, 1, 0, 0) };
  private lampK = 1;
  private giftRoot = new THREE.Group();
  private giftBuilt = new Map<string, { b: BuiltGift; key: string }>();
  private giftLights: THREE.PointLight[] = [];
  private ghost: { b: BuiltGift; ring: THREE.Mesh; kind: GiftKind; variant?: FlowerVariant | null; rot: number; ok: boolean; x: number; z: number } | null = null;
  private ray = new THREE.Raycaster();
  private down: { x: number; y: number } | null = null;
  /** called with a lawn spot when the visitor taps to place the gift being held */
  onPlace?: (x: number, z: number) => void;
  private last = performance.now();
  private disposed = false;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: { name: string; mood?: StyMood; quality?: StyQuality },
  ) {
    const q = opts.quality ?? "high";
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    // one pixel per CSS pixel at most: the low-poly look needs no more, and integrated GPUs pay for every one
    const pr = Math.min(window.devicePixelRatio || 1, 1);
    this.stats.pr = pr;
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // nothing in the garden moves, so the shadow map is drawn once and again only when the light changes
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const w = canvas.clientWidth || window.innerWidth,
      h = canvas.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 600);
    this.camera.position.copy(HOME_POS);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(HOME_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    // zooming out stops where the path ends; turning stays within the front half of the garden
    this.controls.minDistance = 4;
    this.controls.maxDistance = HOME_POS.distanceTo(HOME_TARGET);
    this.controls.maxPolarAngle = 1.5;
    this.controls.minPolarAngle = 0.55;
    this.controls.minAzimuthAngle = -0.85;
    this.controls.maxAzimuthAngle = 0.85;
    this.controls.addEventListener("change", () => (this.moving = 20));
    this.controls.update();

    // sky: a gradient dome with a soft sun (or moon) and, at night, stars
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyU,
        vertexShader: `varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top, hor, glow, sunDir; uniform float disc, stars; varying vec3 v;
          float hash(vec3 p){ p = fract(p*vec3(443.8,441.4,437.2)); p += dot(p, p.yzx+19.19); return fract((p.x+p.y)*p.z); }
          void main(){ float h = clamp(v.y,0.,1.); vec3 c = mix(hor, top, pow(h,.4));
            float s = max(0., dot(v, normalize(sunDir)));
            c += glow * (pow(s, disc)*.75 + pow(s, 4.)*.12);
            if (stars > 0.) { vec3 q = floor(v*260.); float r = hash(q); c += vec3(.9,.95,1.) * step(.9975, r) * stars * smoothstep(.02,.25,v.y); }
            gl_FragColor = vec4(c,1.); }`,
      }),
    );
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog(0xcfdde4, 70, 380);

    this.sun.position.set(15, 9, 3);
    this.sun.target.position.set(0, 0, -3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q === "high" ? 2048 : 1024, q === "high" ? 2048 : 1024);
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 4;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    // the garden itself
    const parts = buildWorld(this.scene, this.H);
    const all = mergeGeometries(
      parts.map((g) => {
        if (!g.attributes.normal) g.computeVertexNormals();
        return g;
      }),
      false,
    );
    parts.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(all, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
    seasonize(mesh.material, this.seasonU, false);
    if (this.H.ground) seasonize(this.H.ground, this.seasonU, true);
    this.scene.add(this.giftRoot);

    this.stats.tris = Math.round(all.attributes.position.count / 3);

    // the name carved on the stone
    this.carveCanvas.width = 256;
    this.carveCanvas.height = 320;
    this.carveTex = new THREE.CanvasTexture(this.carveCanvas);
    this.carveTex.colorSpace = THREE.SRGBColorSpace;
    const carve = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshStandardMaterial({ map: this.carveTex, transparent: true, roughness: 1 }));
    carve.position.set(CP.x, 0.1 + 0.52, CP.z + 0.08 + 0.035);
    this.scene.add(carve);
    this.setName(opts.name);

    // post: ambient occlusion (desktop only), bloom on the glows, a warm grade and a vignette
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: q === "high" ? 2 : 0 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.35, 0.6, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, warm: { value: 0.6 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float warm; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
          float l = dot(c, vec3(.299,.587,.114));
          c = mix(c, c * vec3(1.06, 1.0, .9), warm);
          c = mix(vec3(l), c, 1.12);
          c = mix(c * vec3(.9, .96, 1.08), c, smoothstep(.15, .55, l));
          float v = smoothstep(1.15, .35, length(vUv - .5) * 1.3);
          gl_FragColor = vec4(c * mix(.72, 1., v), 1.); }`,
    });
    this.composer.addPass(this.grade);

    this.setMood(opts.mood ?? "day");
    this.resize();
    window.addEventListener("resize", this.resize);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    this.raf = requestAnimationFrame(this.loop);
  }

  setName(name: string) {
    const x = this.carveCanvas.getContext("2d");
    if (!x) return;
    const t = (name || "").toUpperCase().slice(0, 24);
    x.clearRect(0, 0, 256, 320);
    x.fillStyle = "rgba(95,88,80,0.85)";
    let size = 58;
    x.font = `bold ${size}px Georgia, serif`;
    while (size > 20 && x.measureText(t).width > 220) {
      size -= 2;
      x.font = `bold ${size}px Georgia, serif`;
    }
    x.textAlign = "center";
    x.fillText(t, 128, 120);
    const paw = (cx: number, cy: number, r: number) => {
      x.beginPath();
      x.ellipse(cx, cy, r, r * 1.15, 0, 0, Math.PI * 2);
      x.fill();
    };
    paw(128, 220, 26);
    paw(92, 180, 11);
    paw(112, 165, 12);
    paw(144, 165, 12);
    paw(164, 180, 11);
    this.carveTex.needsUpdate = true;
  }

  setMood(m: StyMood) {
    const s = MOODS[m];
    this.skyU.top.value.setRGB(...s.top);
    this.skyU.hor.value.setRGB(...s.hor);
    this.skyU.glow.value.setRGB(...s.glow);
    this.skyU.sunDir.value.set(...s.sunDir);
    this.skyU.disc.value = s.disc;
    this.skyU.stars.value = s.stars;
    this.sun.color.setHex(s.sun);
    this.sun.intensity = s.sunI;
    this.sun.position.set(...s.sunPos);
    this.hemi.color.setHex(s.hemiSky);
    this.hemi.groundColor.setHex(s.hemiGround);
    this.hemi.intensity = s.hemiI;
    (this.scene.fog as THREE.Fog).color.setHex(s.fog);
    this.renderer.toneMappingExposure = s.exposure;
    this.H.glow.color.setRGB(2.6 * s.lamp, 1.6 * s.lamp, 0.6 * s.lamp);
    flameMaterial.color.setRGB(2.6 * s.lamp, 1.6 * s.lamp, 0.6 * s.lamp);
    this.lampK = s.lamp;
    poolMaterial.color.setRGB(0.32 * s.lamp, 0.19 * s.lamp, 0.06 * s.lamp);
    this.placeGiftLights();
    const wk = Math.min(s.lamp, 2.2);
    this.H.win.color.setRGB(2.2 * wk, 1.5 * wk, 0.6 * wk);
    this.H.lamps.forEach((l) => {
      l.visible = s.lamp > 1.6;
      l.intensity = 2.4 * s.lamp;
      l.distance = m === "night" ? 4.4 : 3.6;
    });
    this.H.cloud.color.setRGB(...s.cloud);
    this.H.fall.color.setScalar(s.water);
    this.bloom.strength = s.bloom;
    this.grade.uniforms.warm.value = s.warm;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setSeason(s: Season) {
    this.seasonU.value.set(...SEASONS[s]);
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Show exactly these gifts; unchanged ones are kept, the rest built or removed. */
  setGifts(list: StyGift[]) {
    const seen = new Set<string>();
    for (const g of list) {
      const key = `${g.kind}|${g.variant ?? ""}|${g.x}|${g.z}|${g.rot ?? 0}|${g.growth ?? 1}`;
      seen.add(g.id);
      const have = this.giftBuilt.get(g.id);
      if (have && have.key === key) continue;
      if (have) this.dropGift(g.id);
      const b = buildStyGift(g);
      this.giftRoot.add(b.group);
      this.giftBuilt.set(g.id, { b, key });
    }
    for (const id of [...this.giftBuilt.keys()]) if (!seen.has(id)) this.dropGift(id);
    this.placeGiftLights();
    this.renderer.shadowMap.needsUpdate = true;
  }

  private dropGift(id: string) {
    const h = this.giftBuilt.get(id);
    if (!h) return;
    this.giftRoot.remove(h.b.group);
    h.b.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.giftBuilt.delete(id);
  }

  private placeGiftLights() {
    const spots: THREE.Vector3[] = [];
    this.giftBuilt.forEach(({ b }) => b.lights.forEach((p) => spots.push(p.clone().applyMatrix4(b.group.matrixWorld.compose(b.group.position, b.group.quaternion, b.group.scale)))));
    this.giftLights.forEach((l, i) => {
      const p = spots[spots.length - 1 - i];
      l.intensity = p ? 1.1 * this.lampK : 0;
      if (p) l.position.copy(p);
    });
  }

  startPlacing(kind: GiftKind, variant?: FlowerVariant | null) {
    this.stopPlacing();
    const b = buildStyGift({ id: "ghost", kind, variant, x: 0, z: 2, growth: 1 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    b.group.add(ring);
    b.group.visible = false;
    this.scene.add(b.group);
    this.ghost = { b, ring, kind, variant, rot: 0, ok: false, x: 0, z: 2 };
  }

  rotateGhost(d: number) {
    if (!this.ghost) return;
    this.ghost.rot += d;
    this.ghost.b.group.rotation.y = this.ghost.rot;
  }

  ghostState() {
    return this.ghost ? { rot: this.ghost.rot } : null;
  }

  stopPlacing() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost.b.group);
    this.ghost.b.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.ghost = null;
  }

  private lawnAt(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
  }

  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY };
  };

  private onMove = (e: PointerEvent) => {
    const gh = this.ghost;
    if (!gh) return;
    const p = this.lawnAt(e);
    if (!p) return;
    gh.x = Math.round(p.x * 100) / 100;
    gh.z = Math.round(p.z * 100) / 100;
    gh.ok = canPlace(gh.x, gh.z);
    gh.b.group.visible = true;
    gh.b.group.position.set(gh.x, 0, gh.z);
    (gh.ring.material as THREE.MeshBasicMaterial).color.set(gh.ok ? 0xffffff : 0xff6a6a);
  };

  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!this.ghost || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    this.onMove(e);
    if (this.ghost?.ok) this.onPlace?.(this.ghost.x, this.ghost.z);
  };

  resetView() {
    this.camera.position.copy(HOME_POS);
    this.controls.target.copy(HOME_TARGET);
    this.controls.update();
  }

  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    // keep the oak and the stone in frame on tall phone screens
    this.camera.fov = w / h < 1 ? 62 : 46;
    this.camera.updateProjectionMatrix();
  };

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (document.hidden) return;
    if (this.H.water) this.H.water.offset.y += dt * 0.9;
    const t = now / 1000;
    this.giftBuilt.forEach(({ b }) => b.update?.(t));
    this.ghost?.b.update?.(t);
    this.controls.update();
    // when nothing is being turned or placed only the water and the gifts move: 30 frames a second is plenty
    this.frame++;
    if (this.moving > 0) this.moving--;
    if (this.moving === 0 && !this.ghost && this.frame % 2) return;
    this.composer.render(dt);
    this.adapt(now);
  };

  // if the GPU can't keep up, draw fewer pixels, then drop the bloom
  private adapt(now: number) {
    this.fpsN++;
    if (!this.fpsT) this.fpsT = now;
    if (now - this.fpsT < 2000) return;
    const fps = (this.fpsN * 1000) / (now - this.fpsT);
    this.fpsT = now;
    this.fpsN = 0;
    const target = this.moving ? 40 : 22;
    if (fps >= target) return;
    this.slow++;
    if (this.slow === 1 && this.stats.pr > 0.75) {
      this.stats.pr = 0.75;
      this.renderer.setPixelRatio(0.75);
      this.composer.setPixelRatio(0.75);
      this.resize();
    } else if (this.slow === 2 && this.stats.pr > 0.6) {
      this.stats.pr = 0.6;
      this.renderer.setPixelRatio(0.6);
      this.composer.setPixelRatio(0.6);
      this.resize();
    }
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.();
  };

  /** Render one frame now (for screenshots and tests). */
  renderOnce() {
    this.controls.update();
    this.composer.render();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerup", this.onUp);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.carveTex.dispose();
    this.H.water?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}

