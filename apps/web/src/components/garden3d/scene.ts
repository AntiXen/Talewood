import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GARDEN_BOUNDS, type CenterpieceId, type FlowerVariant, type GiftKind, type Season } from "@/content/gifts";
import { Butterflies, Fireflies, Presence, SkyLanterns, StringLights, Weather } from "./effects";
import { buildCenterpiece, buildGift, FACING, type Built, type GiftSpec } from "./gifts3d";
import { groundMaterial, Mirror } from "./ground";
import { scannedBoulderGeometry } from "./boulder";
import { photoTexture } from "./materials";
import { loadModel, partMaterial, sizeOf } from "./assets";
import { Kit } from "./kit";
import { lit, MAX_LAMPS, U } from "./materials";
import { Post } from "./post";
import { skyMesh } from "./sky";
import { inSmoothBark, smoothBark } from "./bark";
import { planBeds, stoneGeometry, tuftGeometry, type BedPlan } from "./beds";
import { barkGeometry, blossomTextures, Canopy, oakSprayColor, oakSprayTexture, shrubSprayTexture, sprayCardGeometry, sprayTexture, TreeGen, type Leaf, type Seg } from "./tree";
import { OAK_TRACE } from "./oakTrace";
import { CROWN_CLUMPS, CROWN_MASK, CROWN_VIEW } from "./oakCrown";
import { nicheCurve, ringWallLine, SB, SB_PATH_START, sbPathCentre, sbPathHalf, onTerrace, terraceOutline } from "./storybook";
import { lin, mix, Rng, smooth } from "./util";

export type Mood = "day" | "golden" | "dusk" | "night";
export type Occasion = "birthday" | "anniversary" | null;
export type Facing = "left" | "front" | "right";
export type GardenOptions = {
  name: string;
  centerpiece: CenterpieceId;
  cp: { x: number; z: number; face: Facing };
  gifts: GiftSpec[];
  season: Season;
  mood: Mood;
  occasion?: Occasion;
  rain?: number;
  visitors?: number;
  quality?: "high" | "low";
  /** which oak stands at the centre: the grand oak unless the old one is asked for */
  tree?: "oak" | "grand" | "willow" | "oak3d";
};

const TREE = new THREE.Vector3(0, 0, -2.4);
// the view a visitor arrives at: close enough that the gifts read, with the oak still overhead
const HOME_POS = [0, 1.65, 8.2] as const;
const HOME_TARGET = [0, 1.2, -1.2] as const;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ moods
type MoodParams = {
  sunDir: THREE.Vector3; sunCol: number[]; top: number[]; horizon: number[]; glow: number[]; ambSky: number[]; ambGround: number[];
  fog: number[]; fogDens: number; lampGain: number; stars: number; fireflies: number; wet: number; exposure: number; clouds: number;
  shadowTint: number[]; lightTint: number[]; sat: number; bloom: number; day: number; disc: number; butterflies: number;
};
const MOODS: Record<Mood, MoodParams> = {
  day: {
    sunDir: V(0.5, 0.58, 0.64).normalize(), sunCol: [3.1, 2.85, 2.35], top: [0.1, 0.24, 0.62], horizon: [0.62, 0.74, 0.86], glow: [1, 0.9, 0.7],
    ambSky: [0.3, 0.4, 0.58], ambGround: [0.1, 0.11, 0.05], fog: [0.58, 0.68, 0.8], fogDens: 0.0042, lampGain: 0, stars: 0, fireflies: 0, wet: 0.25,
    exposure: 0.58, clouds: 0.55, shadowTint: [0.92, 0.98, 1.08], lightTint: [1.05, 1, 0.93], sat: 1.04, bloom: 0.15, day: 1, disc: 0.99985, butterflies: 3,
  },
  // late afternoon: a low warm sun from the side, long soft shadows, honeyed haze in the distance
  golden: {
    // an airy, hazy morning: warm low sun, bright pale sky, soft blue shade
    // the reference painting's morning: a clear blue sky with big white clouds, a warm sun high
    // on the right, soft blue haze on the far trees
    sunDir: V(0.62, 0.62, 0.1).normalize(), sunCol: [4.0, 3.45, 2.5], top: [0.08, 0.26, 0.82], horizon: [0.78, 0.95, 1.18], glow: [1.5, 1.25, 0.8],
    ambSky: [0.48, 0.56, 0.7], ambGround: [0.2, 0.2, 0.1], fog: [0.74, 0.86, 1.02], fogDens: 0.0022, lampGain: 0.22, stars: 0, fireflies: 0.08, wet: 0.08,
    exposure: 0.8, clouds: 0.8, shadowTint: [0.9, 0.97, 1.12], lightTint: [1.06, 1.02, 0.92], sat: 1.0, bloom: 0.3, day: 1, disc: 0.99978, butterflies: 4,
  },
  dusk: {
    sunDir: V(0.62, 0.1, -0.78).normalize(), sunCol: [2.3, 1.05, 0.42], top: [0.08, 0.1, 0.28], horizon: [1.05, 0.5, 0.24], glow: [1.7, 0.72, 0.26],
    ambSky: [0.15, 0.13, 0.22], ambGround: [0.06, 0.045, 0.035], fog: [0.52, 0.34, 0.3], fogDens: 0.012, lampGain: 0.6, stars: 0.05, fireflies: 0.4, wet: 0.55,
    exposure: 0.85, clouds: 0.5, shadowTint: [0.9, 0.92, 1.12], lightTint: [1.08, 0.98, 0.88], sat: 1.12, bloom: 0.45, day: 0, disc: 0.99975, butterflies: 0,
  },
  night: {
    sunDir: V(-0.42, 0.55, -0.75).normalize(), sunCol: [0.3, 0.4, 0.58], top: [0.004, 0.008, 0.02], horizon: [0.03, 0.05, 0.085], glow: [0.2, 0.26, 0.36],
    ambSky: [0.03, 0.045, 0.075], ambGround: [0.01, 0.01, 0.012], fog: [0.03, 0.05, 0.075], fogDens: 0.02, lampGain: 1, stars: 1, fireflies: 1, wet: 1,
    exposure: 1.15, clouds: 0.6, shadowTint: [0.95, 1, 1.08], lightTint: [1.05, 1, 0.95], sat: 1, bloom: 0.8, day: 0, disc: 0.99965, butterflies: 0,
  },
};

const LEAF_COLOURS: Record<Season, [string, string][]> = {
  spring: [["#5f8f2a", "#8fb33a"], ["#6e9c33", "#a3c24a"]],
  summer: [["#4f7a2c", "#8fae4a"], ["#5c8634", "#9cba55"]],
  // an English oak turns slowly: mostly olive, tan and ochre, only a little russet
  autumn: [["#7f7a34", "#a39a4a"], ["#a07a36", "#c29d52"], ["#9a6a34", "#b8864a"], ["#8c5a32", "#a8744a"], ["#6f7436", "#8e8f45"]],
  // in winter the crown keeps its dark leaves and the snow settles on top of them
  winter: [["#2f4426", "#465a32"], ["#3a4a2a", "#55623a"]],
};



/** The side path to the bench: from the main path to beside the bench, as [ax, az, bx, bz]. */
export function branchOf(cp: { x: number; z: number }): [number, number, number, number] {
  // in the painting there is no side path: only a pad of flags under the bench
  return [cp.x + SB.bench.x - 0.3, cp.z + SB.bench.z - 0.05, cp.x + SB.bench.x + 0.3, cp.z + SB.bench.z + 0.08];
}
/** The main path's half width at z: narrow by the stone, opening out toward the visitor. */
export function pathHalfWidth(z: number, cp: { x: number; z: number }) {
  return sbPathHalf(z - cp.z);
}
/** Signed distance to the edge of the paths, negative inside (matches the ground shader). */
export function pathDist(x: number, z: number, cp: { x: number; z: number }) {
  const start = cp.z + SB_PATH_START;
  let dMain = z > start && z < 16 ? Math.abs(x - pathCenter(z, cp)) - pathHalfWidth(z, cp) : 9;
  dMain = Math.max(dMain, start - z);
  const [ax, az, bx, bz] = branchOf(cp);
  const pax = x - ax,
    paz = z - az,
    bax = bx - ax,
    baz = bz - az;
  const t = Math.max(0, Math.min(1, (pax * bax + paz * baz) / (bax * bax + baz * baz)));
  const dSide = Math.hypot(pax - bax * t, paz - baz * t) - mix(0.46, 0.4, t);
  return Math.min(dMain, dSide);
}

/** Woods beyond this distance from (0, -4) are drawn into the backdrop, nearer ones every frame. */
const IMP_R = 19.5;

export function pathCenter(z: number, cp: { x: number; z: number }) {
  return cp.x + sbPathCentre(z - cp.z);
}

export class GardenScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  /** the layout measured from the reference painting */
  private sb = true;
  /** far scanned trees: drawn only into the backdrop capture, never in the frame */
  private farGroup = new THREE.Group();
  private post: Post;
  private mirror: Mirror;
  private kit = new Kit();
  private ground!: THREE.Mesh;
  private groundMat!: THREE.ShaderMaterial;
  private grass!: THREE.InstancedMesh;
  private flowers!: THREE.InstancedMesh;
  private oakLeaves!: THREE.InstancedMesh;
  private woodLeaves!: THREE.InstancedMesh;
  private pineLeaves!: THREE.InstancedMesh;
  private woodBark!: THREE.Mesh;
  private woodBarkNear!: THREE.Mesh;
  private woodNear = 0;
  private backdropOn = false;
  private giftsShown = false;
  private arrivals: { g: THREE.Group; s: number; t: number }[] = [];
  private beds!: BedPlan;
  private bedShrubs!: THREE.InstancedMesh;
  private bedFlorets!: THREE.InstancedMesh;
  private bedDaisies!: THREE.InstancedMesh;
  private bedStones!: THREE.InstancedMesh;
  private bedTufts!: THREE.InstancedMesh;
  private trunk = TREE.clone();
  private lightSpans: [THREE.Vector3, THREE.Vector3, number][] = [];
  private grassXZ = new Float32Array(0);
  private lampN = 0;
  private pr = 1;
  private maxPR = 1;
  private perf = { frames: 0, since: 0, good: 0 };
  stats = { fps: 0, pr: 1, level: 2 };
  private grassTotal = 0;
  onContextLost?: () => void;
  private leafData: Leaf[] = [];
  private woodData: { l: Leaf; sp: string; c?: THREE.Vector3; R?: number }[] = [];
  private pineData: Leaf[] = [];
  private canopy!: Canopy;
  private sky!: THREE.Mesh;
  private fixed: Built[] = [];
  private cpBuilt: Built | null = null;
  private giftBuilt = new Map<string, Built>();
  private occasionBuilt: Built[] = [];
  private butterflies: Butterflies;
  private fireflies: Fireflies;
  private weather: Weather;
  private skyLanterns: SkyLanterns;
  private presence: Presence;
  private stringLights: StringLights;
  private ghost: Built | null = null;
  private ghostSpec: GiftSpec | null = null;
  private moodNow: MoodParams;
  private moodTarget: MoodParams;
  private opts: GardenOptions;
  private clock = new THREE.Clock();
  private raf = 0;
  private running = true;
  private ro: ResizeObserver;
  private low: boolean;
  private rainbowTarget = 0;
  onPlace?: (x: number, z: number) => void;

  constructor(canvas: HTMLCanvasElement, opts: GardenOptions) {
    this.opts = opts;
    // the painting's garden: the stone stands in the niche of the wall, just before the oak
    this.sb = opts.tree !== "oak";
    if (this.sb) this.opts.cp = { x: 0, z: TREE.z - 1.2 + SB.trunkBack, face: "front" };
    this.low = opts.quality === "low";
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.maxPR = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 1.5);
    this.pr = Math.min(this.maxPR, 1);
    this.renderer.setPixelRatio(this.pr);
    canvas.addEventListener("webglcontextlost", this.onLost);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const w = canvas.clientWidth || 800,
      h = canvas.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.05, 1200);
    this.camera.position.copy(this.homePos());
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(this.homeTarget());
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minAzimuthAngle = (-3 * Math.PI) / 4;
    this.controls.maxAzimuthAngle = (3 * Math.PI) / 4;
    this.controls.minPolarAngle = 0.95;
    this.controls.maxPolarAngle = this.sb ? 1.6 : 1.52;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 16;
    this.controls.rotateSpeed = 0.55;
    this.controls.update();

    this.post = new Post(this.low ? 2 : 4);
    this.post.setSize(Math.round(w * this.pr), Math.round(h * this.pr));
    this.mirror = new Mirror(Math.round(w * this.mirrorScale()), Math.round(h * this.mirrorScale()));

    this.moodNow = structuredClone(MOODS[opts.mood]);
    this.moodNow.sunDir = MOODS[opts.mood].sunDir.clone();
    this.moodTarget = MOODS[opts.mood];

    this.setupShadows();
    this.buildWorld();
    this.butterflies = new Butterflies(this.kit);
    this.fireflies = new Fireflies(this.low ? 60 : 120, this.kit);
    this.weather = new Weather(this.low ? 1200 : 3000, this.kit);
    this.skyLanterns = new SkyLanterns(this.kit);
    this.presence = new Presence(this.kit);
    this.stringLights = new StringLights(this.kit, this.lightSpans);
    this.scene.add(this.butterflies.group, this.fireflies.points, this.weather.lines, this.weather.flakes, this.skyLanterns.group, this.presence.group, this.stringLights.group);

    this.setCenterpiece(opts.centerpiece, opts.name, opts.cp);
    this.setGifts(opts.gifts);
    this.setSeason(opts.season);
    this.setOccasion(opts.occasion ?? null);
    this.setVisitors(opts.visitors ?? 0);
    this.applyMood(true);
    this.bakeLeafLight();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("click", this.onClick);
    this.loop();
  }

  // ---------------------------------------------------------------- world
  private buildWorld() {
    const k = this.kit;
    this.sky = skyMesh();
    this.scene.add(this.sky);

    this.groundMat = groundMaterial();
    // the lawn's grass picture
    new THREE.TextureLoader().load("/garden3d/tex/lawn-grass.webp", (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      this.groundMat.uniforms.uGrass.value = t;
      this.groundMat.uniforms.uGrassOn.value = 1;
    });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), this.groundMat);
    this.scene.add(this.ground);

    // the oak
    const oak = new TreeGen(2024);
    // each card is a spray of six leaves, so a quarter of the old card count fills the same crown
    oak.leafDensity = this.low ? 12 : 21;
    oak.tipLeaves = this.low ? 18 : 30;
    oak.twigSpread = 0.34;
    oak.innerFill = 0.55;
    const grand = this.opts.tree !== "oak";
    this.trunk = grand ? V(TREE.x, 0, TREE.z - 1.2) : TREE.clone();
    if (grand) {
      // the grand oak: branches that keep their line instead of drooping to the grass, and a
      // fuller crown so its big limbs never read as bare poles
      oak.droop = 0.014;
      // the visitor stands under the crown now, so it fills the screen: keep the inside of the
      // crown thin (it is hardly seen) and the outer sprays a little fewer and larger
      oak.innerFill = 0.3;
      oak.leafDensity = this.low ? 6 : 8.5;
      oak.innerMinY = 4.3; // keep the bole and the fork open to view
      oak.twigSpread = 0.42;
      oak.tipLeaves = this.low ? 14 : 20;
      oak.tracedOak(this.trunk, SB.bedY, SB.oakScale, OAK_TRACE, { clumps: CROWN_CLUMPS, mask: CROWN_MASK, view: CROWN_VIEW }, this.low ? 9 : 14);
    }
    else oak.oak(TREE, 1);
    // shuffle so the few leaves kept in winter are spread over the whole crown
    {
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = oak.leaves.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [oak.leaves[i], oak.leaves[j]] = [oak.leaves[j], oak.leaves[i]];
      }
    }
    this.lightSpans = this.garlandSpans(oak.segs);
    const leafSize = (this.low ? 0.3 : 0.255) * (grand ? 1.05 : 1);
    this.leafData = oak.leaves;
    // same leaf area in the light volume as the single-leaf crown it replaces
    this.canopy = new Canopy(
      oak.leaves.map((l) => l.p),
      ((this.sb ? 0.55 : 1) * (0.085 * 0.085 * 1.1 * 128000)) / oak.leaves.length,
    );
    this.uploadCanopy();
    // trunk and big limbs as one smooth surface; the thinner branches as tapered cylinders
    // the painting's trunk is a warm brown, not grey
    const barkMat = lit({ vertexColors: true, gloss: 0.12, canopy: true, flex: 0.012, snowCap: 0.8, bark: true, ...(this.sb ? { color: [1.45, 1.05, 0.68] as [number, number, number] } : {}) });
    const bark = new THREE.Group();
    bark.add(new THREE.Mesh(smoothBark(oak.segs, this.low ? 0.065 : 0.05, MOODS.day.sunDir, this.sb ? SB.bedY : 0), barkMat));
    bark.add(new THREE.Mesh(barkGeometry(oak.segs.filter((sg) => !inSmoothBark(sg)), this.low ? 0.6 : 1, MOODS.day.sunDir), barkMat));
    bark.traverse((o) => o.layers.enable(1));
    this.scene.add(bark);
    const oakTex = oakSprayTexture(6, 256, 11);
    this.oakLeaves = this.leafMesh(
      oak.leaves,
      leafSize,
      oakTex,
      (l) => {
        const d = Math.hypot(l.p.x - this.trunk.x, l.p.z - this.trunk.z);
        return 0.12 + 0.75 * smooth(0.6, grand ? 8 : 6.5, d) + 0.15 * smooth(3, 9, l.p.y);
      },
      false,
      oakSprayColor(6, 256, 11),
    );
    this.scene.add(this.oakLeaves);
    if (this.opts.tree === "willow" || this.opts.tree === "oak3d") {
      // trying a modelled tree in the oak's place: the drawn oak is kept but not shown
      bark.visible = false;
      this.oakLeaves.visible = false;
      if (this.opts.tree === "willow") void this.placeWillow();
      else void this.placeOak3d();
    }
    this.buildBeds();

    // the woods around the garden, all the way round so turning the view never finds an edge
    const r = new Rng(555);
    const woodLeaves: Leaf[] = [],
      pines: Leaf[] = [];
    const woodSegs: Seg[] = [];
    // each tree's crown: its middle and reach, so its leaves can shade one another when lit
    const pushCrown = (leaves: Leaf[], sp: string) => {
      if (!leaves.length) return;
      const c = new THREE.Vector3();
      for (const l of leaves) c.add(l.p);
      c.divideScalar(leaves.length);
      let R = 0.5;
      for (const l of leaves) R = Math.max(R, l.p.distanceTo(c));
      for (const l of leaves) this.woodData.push({ l, sp, c, R });
    };
    // A wood edge in rows beyond the fence, so no gap shows through: low shrubby growth in front,
    // broadleaf trees behind it, taller trees and a few conifers at the back. Heights are kept so
    // open sky shows above the crowns. All of it is drawn into the backdrop, not every frame.
    type Spot = { x: number; z: number; h: number; sp: "broad" | "poplar" | "pine"; dens: number };
    const spots: Spot[] = [];
    const rows: [number, number, number, number, number][] = this.sb
      ? [
          // the painting has open meadow out to the fence and beyond it; the round-topped trees
          // that stand far off are Poly Haven's scanned trees (placed with the models), with a
          // thin row of drawn ones behind them to close the gaps
          [104, 118, 9, 12, 16],
        ]
      : [
          // radius from, to, spacing along the row, height from, to
          [21.5, 23.5, 1.7, 3, 4.8],
          [24, 28, 2.6, 6.5, 9.5],
          [29, 36, 3.2, 8.5, 12],
          [38, 50, 4.5, 10, 14],
        ];
    rows.forEach(([r0, r1, step, h0, h1], row) => {
      const mid = (r0 + r1) / 2;
      const n = Math.round((2 * Math.PI * mid) / (step * (this.low ? 1.6 : 1)));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r.range(-0.4, 0.4) / n;
        // thinner behind the visitor's usual view, which only a full turn shows
        if (Math.sin(a) > 0.55 && r.next() < 0.4) continue;
        // far off, the trees stand in loose groups with meadow between, not in a ruled line
        if (this.sb && Math.sin(a * 7 + row * 2.1) + 0.6 * Math.sin(a * 17.3 + 1) < -0.35) continue;
        const rad = r.range(r0, r1);
        const roll = r.next();
        const sp: Spot["sp"] = this.sb ? (roll < 0.85 ? "broad" : "poplar") : row === 0 ? "broad" : roll < (row === 3 ? 0.4 : 0.62) ? "broad" : roll < 0.85 ? "poplar" : "pine";
        spots.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4, h: r.range(h0, h1) * (sp === "poplar" ? 1.15 : 1), sp, dens: this.sb ? 4 : row === 0 ? 2.6 : 1.2 });
      }
    });
    for (let i = 0; i < spots.length; i++) {
      const { x, z, h: hgt, sp, dens } = spots[i];
      const t = new TreeGen(1000 + i);
      t.leafDensity = (this.low ? 1 : 1.6) * dens;
      t.tipLeaves = (this.low ? 3 : 5) * (this.sb ? 3 : 1);
      t.twigSpread = (0.35 + hgt * 0.03) * (this.sb ? 1.6 : 1);
      if (this.sb) t.roundTree(V(x, 0, z), hgt, hgt * r.range(0.36, 0.45), this.low ? 0.3 : 0.45, 3.2);
      else t.small(V(x, 0, z), hgt, sp);
      woodSegs.push(...t.segs);
      for (const l of t.leaves) (sp === "pine" ? pines : woodLeaves).push(l);
      if (sp !== "pine") pushCrown(t.leaves, sp);
    }
    // flowering trees just beyond the fence: white and pink blossom over the meadow
    const br = new Rng(4242);
    // as in the reference: a white one and a pink one each side of the oak, and more behind
    const BLOSSOM: [number, number][] = [
      [-10.5, -5.5], [-7.5, -11], [10, -9.5], [12, -4], [-13.5, -1], [13.5, 0.5],
      [-4, -17], [5, -17.5], [-12, -14], [12.5, -14], [0, -19],
    ];
    // in the painting: one white tree far off on the left, one pink on the right, and no others
    const cp0 = this.opts.cp;
    // (in the painting's garden the two blossom trees are Poly Haven's scanned tree, placed with
    // the models)
    const bl = this.sb
      ? []
      : BLOSSOM.slice(0, this.low ? 6 : BLOSSOM.length).map(([x, z], i) => ({ x, z, h: br.range(5, 6.4), kind: i % 3 === 1 ? "pink" : "white" }));
    bl.forEach((b, i) => {
      const t = new TreeGen(3000 + i);
      t.leafDensity = (this.low ? 0.5 : 0.8) * (this.sb ? 2.2 : 1);
      t.tipLeaves = (this.low ? 3 : 5) * (this.sb ? 2 : 1);
      t.twigSpread = 0.5;
      if (this.sb) t.roundTree(V(b.x, 0, b.z), b.h, b.h * 0.42, this.low ? 2.2 : 3.4);
      else t.small(V(b.x, 0, b.z), b.h, "broad");
      woodSegs.push(...t.segs);
      woodLeaves.push(...t.leaves);
      pushCrown(t.leaves, b.kind);
    });
    // two smaller oaks frame the garden at the sides
    for (const [x, z, s, seed] of (this.sb ? [] : [
      [-21, -23, 0.7, 901],
      [22, -23, 0.62, 902],
    ]) as [number, number, number, number][]) {
      const t = new TreeGen(seed);
      t.leafDensity = this.low ? 2.5 : 4;
      t.tipLeaves = this.low ? 6 : 10;
      t.oak(V(x, 0, z), s);
      woodSegs.push(...t.segs);
      woodLeaves.push(...t.leaves);
      pushCrown(t.leaves, "oak");
    }
    this.pineData = pines;
    // far trees: trunks and limbs only; twigs that small are lost in the leaves at that distance
    // near trees (inside the backdrop's radius) and far ones are kept apart: the far ones are drawn
    // only into the backdrop, so every frame skips them entirely
    const isFar = (p: THREE.Vector3) => Math.hypot(p.x, p.z + 4) >= IMP_R;
    const segs = woodSegs.filter((sg) => sg.depth <= 2);
    const woodBarkMat = lit({ vertexColors: true, gloss: 0.05, snowCap: 0.6, bark: true });
    this.woodBark = new THREE.Mesh(barkGeometry(segs.filter((sg) => isFar(sg.a)), 0.4, MOODS.day.sunDir), woodBarkMat);
    this.woodBarkNear = new THREE.Mesh(barkGeometry(segs.filter((sg) => !isFar(sg.a)), 0.4, MOODS.day.sunDir), woodBarkMat);
    this.scene.add(this.woodBark, this.woodBarkNear);
    // the near trees' leaves first, so the frame can draw just those
    const order = woodLeaves.map((l, i) => [isFar(l.p) ? 1 : 0, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]);
    const sortedLeaves = order.map((i) => woodLeaves[i]);
    const sortedData = order.map((i) => this.woodData[i]);
    for (let i = 0; i < sortedLeaves.length; i++) woodLeaves[i] = sortedLeaves[i];
    this.woodData = sortedData;
    this.woodNear = woodLeaves.filter((l) => !isFar(l.p)).length;
    // the woods wear real photographed leaves (Poly Haven, CC0): their outline and their veins
    this.woodLeaves = this.leafMesh(woodLeaves, this.low ? 1.35 : 1.25, photoTexture("spray-a"), () => 0.45, false, photoTexture("spray-c"), 0.3);
    this.pineLeaves = this.leafMesh(pines, 0.1, sprayTexture(), () => 0.25, true);
    this.scene.add(this.woodLeaves, this.pineLeaves);
    for (const m of [this.woodLeaves, this.pineLeaves]) {
      const mat = m.material as THREE.ShaderMaterial;
      mat.defines.IMPSPLIT = "";
      mat.needsUpdate = true;
    }
    for (const m of [this.woodLeaves, this.pineLeaves]) {
      const mat = m.material as THREE.ShaderMaterial;
      mat.defines.IMPSPLIT = "";
      mat.needsUpdate = true;
    }
    this.buildBackdrop();

    // hills on the horizon
    const hills = new THREE.Group();
    for (let layer = 0; layer < 2; layer++) {
      const R = 150 + layer * 90,
        g = new THREE.CylinderGeometry(R, R, 1, 96, 3, true);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const a = Math.atan2(z, x);
        const top = 8 + layer * 10 + 10 * (Math.sin(a * 3 + layer) * 0.5 + 0.5) * (0.5 + 0.5 * Math.sin(a * 7.3 + 1.2));
        p.setY(i, y > 0 ? top : -1);
      }
      g.computeVertexNormals();
      hills.add(new THREE.Mesh(g, lit({ color: [0.05, 0.08, 0.035], side: THREE.DoubleSide })));
    }
    this.scene.add(hills);
    // the painting's meadow rises gently beyond the fence, so the far trees stand on it with their
    // trunks hidden in the grass
    if (this.sb) {
      const R = 19.6,
        g = new THREE.CylinderGeometry(R, R + 30, 1, 120, 4, true);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const a = Math.atan2(z, x);
        const top = 1.15 + 0.35 * Math.sin(a * 4 + 0.7) + 0.2 * Math.sin(a * 9.3);
        p.setY(i, y > 0 ? top : -0.3);
      }
      g.translate(0, 0, -4);
      g.computeVertexNormals();
      const rise = new THREE.Mesh(g, lit({ color: lin("#7d9a42"), side: THREE.DoubleSide, gloss: 0.02 }));
      this.scene.add(rise);
    }

    this.buildGrass();
    this.buildFence(k);

    // short bollard lights along the paths, part of every garden
    this.lampSpots().forEach(({ x, z }, i) => {
      const b = buildGift(k, { id: "path-lamp-" + i, kind: "porchlight", variant: "bollard", x, z, rot: 0 });
      this.fixed.push(b);
      this.scene.add(b.group);
    });
  }

  /**
   * Poly Haven's scanned mossy rocks, sorrel, celandine, moss and a broadleaf tree, placed once they
   * arrive. The mossy rocks take the places of the procedural boulders round the resting place.
   */
  /** The oak model Amit sent, standing on the raised bed, as wide as the painting's oak. */
  private async placeOak3d() {
    const parts = (await loadModel("oak3d"))[0];
    const b = new THREE.Box3();
    for (const p of parts) (p.geo.computeBoundingBox(), b.union(p.geo.boundingBox!));
    const c = b.getCenter(V(0, 0, 0));
    const s = 9.6 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    const bark = parts.find((p) => !/leaf/.test(p.name));
    // ---- an older tree: the trunk thickened toward its foot, the branches left as they are
    let ax = c.x,
      az = c.z;
    if (bark) {
      const pos = bark.geo.attributes.position as THREE.BufferAttribute;
      let n = 0,
        sx = 0,
        sz = 0;
      for (let i = 0; i < pos.count; i++)
        if (pos.getY(i) < b.min.y + 3) {
          sx += pos.getX(i);
          sz += pos.getZ(i);
          n++;
        }
      if (n) [ax, az] = [sx / n, sz / n];
      // in model units: the trunk is about 2.5 across its half-width, and splits from ~8 up
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        const h = y - b.min.y,
          d = Math.hypot(x - ax, z - az);
        const w = smooth(7.5, 4.5, d) * smooth(22, 0, h);
        const f = 1 + 0.85 * w;
        pos.setXYZ(i, ax + (x - ax) * f, y, az + (z - az) * f);
      }
      pos.needsUpdate = true;
      bark.geo.computeVertexNormals();
    }
    // ---- a taller trunk: everything below where the limbs part is stretched upward, and the
    // whole crown lifted by the same amount, so the shape above is unchanged
    const forkY = b.min.y + 9,
      stretch = 1.75;
    for (const p of parts) {
      const pos = p.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        pos.setY(i, y + (stretch - 1) * Math.min(Math.max(0, y - b.min.y), forkY - b.min.y));
      }
      pos.needsUpdate = true;
      p.geo.computeBoundingBox();
      p.geo.computeBoundingSphere();
    }
    const g = new THREE.Group();
    const barkTint: [number, number, number] = [1.05, 0.98, 0.84];
    for (const p of parts) {
      const leaf = /leaf/.test(p.name);
      const mat = leaf ? partMaterial(p, { flex: 0.25, trans: 0.4, color: [0.78, 0.88, 0.66] }) : partMaterial(p, { gloss: 0.1, color: barkTint });
      const m = new THREE.Mesh(p.geo, mat);
      m.position.set(-c.x, -b.min.y, -c.z);
      if (!leaf) m.layers.enable(1);
      g.add(m);
    }
    g.scale.setScalar(s);
    const baseY = this.sb ? SB.bedY - 0.05 : 0;
    g.position.set(this.trunk.x, baseY, this.trunk.z);
    this.scene.add(g);
    // ---- the foot: a flared base and thick roots running out over the bed, in a bark that
    // matches the model's
    const foot = V(this.trunk.x + (ax - c.x) * s, baseY, this.trunk.z + (az - c.z) * s);
    const t = new TreeGen(77);
    t.oakFoot(foot, baseY);
    const footMat = lit({ vertexColors: true, gloss: 0.1, canopy: true, flex: 0.004, snowCap: 0.8, bark: true, color: [0.82, 0.78, 0.62] });
    const footMesh = new THREE.Mesh(smoothBark(t.segs, this.low ? 0.06 : 0.045, MOODS.day.sunDir, baseY), footMat);
    footMesh.layers.enable(1);
    this.scene.add(footMesh);
  }

  /** A weeping willow (the model Amit sent) standing on the raised bed where the oak was. */
  private async placeWillow() {
    const parts = (await loadModel("willow"))[0];
    const b = new THREE.Box3();
    for (const p of parts) (p.geo.computeBoundingBox(), b.union(p.geo.boundingBox!));
    const c = b.getCenter(V(0, 0, 0));
    // the crown about as wide as the painting's oak (9 m), standing on the bed
    const s = 9 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    const g = new THREE.Group();
    for (const p of parts) {
      const leaf = /leaf/.test(p.name),
        stem = /stem/.test(p.name);
      const mat = leaf
        ? partMaterial(p, { flex: 0.35, trans: 0.45, color: [0.62, 0.78, 0.42] })
        : stem
          ? lit({ color: [0.2, 0.26, 0.08], gloss: 0.05, flex: 0.3, side: THREE.DoubleSide })
          : lit({ color: lin("#6b5238"), gloss: 0.08, surface: "wood" });
      const m = new THREE.Mesh(p.geo, mat);
      m.position.set(-c.x, -b.min.y, -c.z);
      if (!leaf) m.layers.enable(1);
      g.add(m);
    }
    g.scale.setScalar(s);
    g.position.set(this.trunk.x, this.sb ? SB.bedY - 0.15 * s : 0, this.trunk.z);
    this.scene.add(g);
  }

  /**
   * Poly Haven's scanned plants (CC0) where the painting has them: the two blossom trees behind
   * the oak, ferns round the birdbath and along the fence, tall grasses at the fence and in the
   * meadow's corners, and bushes behind the fence by the blossom trees.
   */
  private async placeStorybookModels(
    M: (x: number, y: number, z: number, rot: number, sx: number, sy?: number, sz?: number) => THREE.Matrix4,
    place: (parts: Awaited<ReturnType<typeof loadModel>>[number], mats: THREE.Matrix4[], extra?: object, cast?: boolean, tint?: (i: number) => [number, number, number]) => void,
    r: Rng,
  ) {
    const cp = this.opts.cp;
    // each variant stood on the origin
    const ground = (variants: Awaited<ReturnType<typeof loadModel>>) => {
      for (const v of variants) {
        const b = new THREE.Box3();
        for (const p of v) (p.geo.computeBoundingBox(), b.union(p.geo.boundingBox!));
        const c = b.getCenter(V(0, 0, 0));
        for (const p of v) p.geo.translate(-c.x, -b.min.y, -c.z);
      }
      return variants;
    };
    // ---- the two blossom trees: one scanned tree, its leaves re-coloured white and pink
    const tree = ground(await loadModel("blossomtree"))[0];
    const tl = new THREE.TextureLoader();
    const load = (n: string) =>
      new Promise<THREE.Texture>((res) =>
        tl.load(`/garden3d/tex/${n}.webp`, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          res(t);
        }),
      );
    const tex: Record<string, THREE.Texture> = { white: await load("blossom-white"), pink: await load("blossom-pink") };
    const th = sizeOf(tree[0].geo).y;
    for (const b of SB.blossoms) {
      const s = b.h / Math.max(th, 1);
      const m = M(cp.x + b.x, 0, cp.z + b.z, b.kind === "white" ? 0.6 : 2.4, s * 0.8, s, s * 0.8);
      for (const part of tree) {
        const leaves = /leaves/.test(part.name);
        const mesh = new THREE.InstancedMesh(
          part.geo,
          leaves
            ? partMaterial({ ...part, map: tex[b.kind] }, { flex: 0.2, trans: 0.6 })
            : partMaterial(part, { surface: "wood", color: [0.75, 0.6, 0.5] }),
          1,
        );
        mesh.setMatrixAt(0, m);
        mesh.frustumCulled = false;
        if (!leaves) mesh.layers.enable(1);
        mesh.instanceMatrix.needsUpdate = true;
        this.scene.add(mesh);
      }
    }
    // ---- the far trees, in loose groups all round on the rising meadow; they are drawn once into
    // the backdrop, so their detail costs nothing per frame
    {
      const ft = ground(await loadModel("fartree"))[0];
      const mats: THREE.Matrix4[] = [];
      for (const [r0, r1, step] of [[58, 68, 6.5], [72, 92, 8]] as const) {
        const mid = (r0 + r1) / 2;
        const n = Math.round((2 * Math.PI * mid) / step) * (this.low ? 0.6 : 1);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + r.range(-0.03, 0.03);
          if (Math.sin(a * 7 + r0) + 0.6 * Math.sin(a * 17.3 + 1) < -0.35) continue;
          const rad = r.range(r0, r1);
          const s = r.range(3.0, 4.3);
          mats.push(M(Math.cos(a) * rad, -0.2, Math.sin(a) * rad - 4, r.range(0, 6.3), s, s * r.range(0.9, 1.15), s));
        }
      }
      for (const part of ft) {
        const mesh = new THREE.InstancedMesh(part.geo, partMaterial(part, /leaves/.test(part.name) ? { trans: 0.3, color: [0.3, 0.55, 0.22] } : { surface: "wood" }), mats.length);
        mats.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.frustumCulled = false;
        this.farGroup.add(mesh);
      }
      this.farGroup.visible = false;
      this.scene.add(this.farGroup);
      if (this.backdrop) this.scheduleBackdrop([0.1, 1.5]);
    }
    // ---- ferns
    const fern = ground(await loadModel("fern", true));
    const fm: THREE.Matrix4[][] = fern.map(() => []);
    const putFern = (x: number, z: number, s: number) => fm[Math.floor(r.next() * fern.length)].push(M(x, 0, z, r.range(0, 6.3), s));
    for (const [x, z] of [[3.86, 3.0], [4.5, 3.9], [3.7, 4.35], [2.75, 2.55], [4.95, 2.6], [5.3, 3.5], [4.2, 2.2]]) putFern(cp.x + x, cp.z + z, r.range(2.2, 2.8));
    for (const [x, z] of [[-5.3, -0.6], [-3.4, -0.9], [-5.9, 0.6]]) putFern(cp.x + x, cp.z + z, r.range(2.0, 2.5));
    // grasses, ferns and bushes along the fence, thicker by the blossom trees
    const F = SB.fence;
    const grass = ground(await loadModel("tallgrass", true));
    const gm: THREE.Matrix4[][] = grass.map(() => []);
    const putGrass = (x: number, z: number, s: number) => gm[Math.floor(r.next() * grass.length)].push(M(x, 0, z, r.range(0, 6.3), s, s * r.range(1.0, 1.5), s));
    for (let x = -F.half; x <= F.half; x += r.range(0.5, 1.3)) {
      const z = cp.z + F.back + r.range(-0.4, 0.5);
      const near = Math.min(Math.abs(x - SB.blossoms[0].x - cp.x), Math.abs(x - SB.blossoms[1].x - cp.x));
      if (r.next() < 0.9) putGrass(x, z, r.range(3.4, 4.8));
      if (r.next() < 0.6) putGrass(x + r.range(-0.4, 0.4), z + r.range(0.3, 0.9), r.range(3.0, 4.2));
      if (r.next() < (near < 6 ? 0.45 : 0.18)) putFern(x + r.range(-0.3, 0.3), z + r.range(-0.3, 0.3), r.range(2.0, 2.6));
    }
    // round the two blossom trees' feet and in the meadow's front corners, as in the painting
    for (const b of SB.blossoms)
      for (let i = 0; i < 14; i++) {
        const a = r.range(0, 6.3),
          d = r.range(0.6, 2.6);
        putGrass(cp.x + b.x + Math.cos(a) * d, cp.z + b.z + Math.sin(a) * d, r.range(3.2, 4.4));
      }
    for (let i = 0; i < 0; i++) {
      // (no tall grass by the path: left out to keep the frame rate up)
      const side = i % 2 ? 1 : -1;
      const x = cp.x + side * r.range(4.6, 9.5),
        z = cp.z + r.range(1.0, 8.5);
      if (pathDist(x, z, cp) < 1.0) continue;
      putGrass(x, z, r.range(2.8, 4.0));
    }
    fern.forEach((v, i) => fm[i].length && place(v, fm[i], { flex: 0.25 }));
    grass.forEach((v, i) => gm[i].length && place(v, gm[i], { flex: 0.45 }));
    // ---- bushes behind the fence by the blossom trees, and behind the bench
    const bush = ground(await loadModel("bush", true));
    const bm: THREE.Matrix4[][] = bush.map(() => []);
    for (const [x, z, s] of [
      [-9.2, -6.0, 1.0], [-11.6, -6.6, 1.15], [-13.6, -7.4, 1.0], [-7.4, -5.9, 0.8], [9.4, -6.0, 1.0], [11.4, -6.4, 1.1], [13.6, -7.0, 1.0], [7.6, -5.8, 0.8], [-6.1, -1.4, 0.9], [-4.4, -1.6, 0.75],
    ])
      bm[Math.floor(r.next() * bush.length)].push(M(cp.x + x, 0, cp.z + z, r.range(0, 6.3), s * r.range(0.9, 1.1)));
    bush.forEach((v, i) => bm[i].length && place(v, bm[i], { flex: 0.15 }));
  }

  private async placeModels(stoneMats: THREE.Matrix4[]) {
    const cp = this.opts.cp;
    const r = new Rng(808);
    const add = (mesh: THREE.InstancedMesh, cast = false) => {
      mesh.frustumCulled = false;
      if (cast) mesh.layers.enable(1);
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
    };
    const place = (parts: Awaited<ReturnType<typeof loadModel>>[number], mats: THREE.Matrix4[], extra = {}, cast = false, tint?: (i: number) => [number, number, number]) => {
      for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geo, partMaterial(part, extra), mats.length);
        mats.forEach((m, i) => mesh.setMatrixAt(i, m));
        if (tint) {
          const c = new THREE.Color();
          mats.forEach((_, i) => mesh.setColorAt(i, c.setRGB(...tint(i))));
        }
        add(mesh, cast && !part.cutout);
      }
    };
    const M = (x: number, y: number, z: number, rot: number, sx: number, sy = sx, sz = sx) =>
      new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), V(sx, sy, sz));
    try {
      // ---- mossy rocks: each normalised to a unit across, base a little below the origin
      const rocks = await loadModel("rock_moss", true);
      for (const variant of rocks)
        for (const part of variant) {
          const b = (part.geo.computeBoundingBox(), part.geo.boundingBox!);
          const sz = b.getSize(V(0, 0, 0)),
            ctr = b.getCenter(V(0, 0, 0));
          const k = 1 / Math.max(sz.x, sz.z);
          part.geo.translate(-ctr.x, -b.min.y, -ctr.z);
          // a common height too, so the plan's sizes mean the same for every rock
          part.geo.scale(k, 0.8 / sz.y, k);
          part.geo.translate(0, -0.36, 0);
        }
      // a few big mossy rocks set into the planting: at the wall's opening and out at the sides
      const tr = this.trunk;
      const accents: [number, number, number, number][] = this.sb ? [] : [
        [cp.x - 1.15, cp.z + 0.95, 0.62, 0.5],
        [cp.x + 1.2, cp.z + 0.9, 0.55, 0.45],
        [tr.x - 4.9, tr.z + 1.6, 0.8, 0.6],
        [tr.x + 4.8, tr.z + 2.2, 0.7, 0.55],
        [tr.x - 3.6, tr.z - 3.9, 0.9, 0.7],
        [tr.x + 3.9, tr.z - 3.6, 0.85, 0.65],
      ];
      const per: THREE.Matrix4[][] = rocks.map(() => []);
      accents.forEach(([x, z, w, h], i) => per[i % rocks.length].push(M(x, h * 0.3, z, r.range(0, 6.3), w, h, w * 0.85)));
      rocks.forEach((v, i) => per[i].length && place(v, per[i], { gloss: 0.12, snowCap: 0.9 }, true, () => { const t = r.range(1.45, 1.75); return [t, t * 1.12, t * 1.6]; }));

      // ---- moss at the foot of the rocks
      const moss = (await loadModel("moss"))[0];
      const mossSz = sizeOf(moss[0].geo);
      const mm: THREE.Matrix4[] = [];
      const p = V(0, 0, 0),
        q = new THREE.Quaternion(),
        sc = V(0, 0, 0);
      // along the foot of the wall, outside and in
      for (const m of stoneMats) {
        m.decompose(p, q, sc);
        if (p.y > 0.1 || r.next() < 0.45) continue;
        // none on the terrace's flags and kerb
        if (this.sb && Math.hypot((p.x - cp.x) / 1.7, (p.z - cp.z - 1.0) / 1.45) < 1) continue;
        for (let j = 0; j < 2; j++) {
          const a = r.range(0, Math.PI * 2);
          mm.push(M(p.x + Math.cos(a) * sc.x * 0.5, 0, p.z + Math.sin(a) * sc.z * 0.5, r.range(0, 6.3), (0.35 / mossSz.x) * r.range(0.7, 1.2)));
        }
      }
      place(moss, mm);

      // ---- sorrel: low clover-like clumps round the inside of the rocks and in the front beds
      const sorrel = (await loadModel("sorrel"))[0];
      const srS = 1.0 / Math.max(sizeOf(sorrel[0].geo).x, 0.01);
      const sm: THREE.Matrix4[] = [];
      const tr2 = this.trunk,
        wr = Math.max(3.2, Math.hypot(cp.x - tr2.x, cp.z - tr2.z) + 0.75);
      for (let i = 0; i < (this.sb ? 0 : 34); i++) {
        const u = r.range(0, Math.PI * 2),
          k = r.range(0.4, 0.9);
        if (Math.abs(Math.atan2(Math.sin(u - Math.PI / 2), Math.cos(u - Math.PI / 2))) < 0.5) continue;
        sm.push(M(tr2.x + Math.cos(u) * wr * k, 0, tr2.z + Math.sin(u) * wr * k, r.range(0, 6.3), srS * r.range(0.8, 1.3)));
      }
      for (let i = 0; i < (this.sb ? 0 : 26); i++) {
        const side = i % 2 ? 1 : -1;
        const z = cp.z + r.range(4.6, 8.6);
        sm.push(M(pathCenter(z, cp) + side * (pathHalfWidth(z, cp) + r.range(0.35, 2.8)), 0, z, r.range(0, 6.3), srS * r.range(0.8, 1.4)));
      }
      place(sorrel, sm, { flex: 0.3 });

      // ---- celandine: patches of small yellow flowers in the lawn, clear of the paths
      const cel = (await loadModel("celandine"))[0];
      const cm: THREE.Matrix4[] = [];
      for (const [x, z, rot] of [[-3.2, 4.6, 0.3], [3.6, 5.0, -0.4], [-5.2, 1.6, 1.2], [5.4, 1.2, 2.0], [-2.6, 7.8, 0.8], [3.0, 8.2, -1.1], [-6.4, -2.4, 0.5], [6.6, -2.8, 2.6]] as const)
        if (!this.sb && pathDist(x, z + cp.z, cp) > 1.3) cm.push(M(x, 0, z + cp.z, rot, r.range(1.5, 1.8)));
      place(cel, cm, { flex: 0.25 });
      // the lawn is cut short where the celandine grows, or it would hide it
      const pp = V(0, 0, 0),
        qq = new THREE.Quaternion(),
        ss = V(0, 0, 0);
      for (const m of cm) {
        m.decompose(pp, qq, ss);
        const dir = V(1, 0, 0).applyQuaternion(qq);
        for (const t of [-1.1, 0, 1.1]) this.beds.clears.push([pp.x + dir.x * t * ss.x, pp.z + dir.z * t * ss.x, 0.9, 0.2]);
      }
      // and round the sorrel in the front beds
      for (const m of sm) {
        m.decompose(pp, qq, ss);
        this.beds.clears.push([pp.x, pp.z, 0.55, 0.25]);
      }
      if (this.sb) await this.placeStorybookModels(M, place, r);
      this.refreshLights();

      // ---- broadleaf trees just beyond the fence
      const tree: Awaited<ReturnType<typeof loadModel>>[number] = []; // the island trees are left out: hidden by the oak and costly
      const trees = [
        M(-8.5, 0, -15, 0.4, 1.9),
        M(9.5, 0, -15.5, 2.1, 1.8),
        M(-16, 0, -6, 1.3, 1.85),
        M(16.5, 0, -5.5, 4.0, 1.95),
      ];
      place(tree, trees, { snowCap: 0.6 }, true, () => [0.95, 1, 0.95]);
      this.shadowDirty = true;
    } catch (e) {
      console.warn("garden models", e);
    }
  }

  // ---------------------------------------------------------------- the woods as a backdrop
  // The far woods (beyond 19.5 m) are drawn into a cube map from the middle of the garden only
  // when the light or the season changes, and shown every frame on a sphere just inside them: an
  // impostor. Each frame then draws one textured sphere instead of tens of thousands of leaves.
  private backdrop!: { cam: THREE.CubeCamera; rt: THREE.WebGLCubeRenderTarget; mesh: THREE.Mesh };
  private captureAt: number[] = [];
  private buildBackdrop() {
    const size = this.low ? 512 : 1024;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const cam = new THREE.CubeCamera(0.5, 400, rt);
    cam.position.set(0, 1.7, -4);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: rt.texture }, uCen: { value: cam.position } },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() {
          vW = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform samplerCube uCube;
        uniform vec3 uCen;
        varying vec3 vW;
        void main() {
          vec4 c = textureCube(uCube, normalize(vW - uCen));
          // distant leaves are smaller than a texel, so their coverage arrives as a partial
          // alpha: keep it as coverage instead of cutting at one half, or the crowns go thin
          float a = smoothstep(.08, .45, c.a);
          if (a < .02) discard;
          gl_FragColor = vec4(c.rgb / max(c.a, .45), a);
        }`,
      side: THREE.BackSide,
    });
    mat.alphaToCoverage = true;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(21, 64, 32), mat);
    mesh.position.copy(cam.position);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.scene.add(mesh);
    this.backdrop = { cam, rt, mesh };
    // a few captures while textures and baked light settle in
    this.scheduleBackdrop([0.4, 3.5]);
  }
  private scheduleBackdrop(secs: number[]) {
    const now = performance.now();
    this.captureAt = [...this.captureAt, ...secs.map((s) => now + s * 1000)].sort((a, b) => a - b);
  }
  private captureBackdrop() {
    const b = this.backdrop;
    const keep = new Set<THREE.Object3D>([this.woodLeaves, this.pineLeaves, this.woodBark, this.farGroup]);
    this.farGroup.visible = true;
    const full = this.woodData.length;
    this.woodLeaves.count = full;
    this.woodBark.visible = this.pineLeaves.visible = true;
    const was = this.scene.children.map((o) => o.visible);
    this.scene.children.forEach((o) => (o.visible = keep.has(o)));
    const bg = this.scene.background;
    this.scene.background = null;
    const cc = new THREE.Color();
    this.renderer.getClearColor(cc);
    const ca = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0x000000, 0);
    U.uImp.value.x = 2;
    b.cam.update(this.renderer, this.scene);
    U.uImp.value.x = 1;
    this.renderer.setClearColor(cc, ca);
    this.scene.background = bg;
    this.scene.children.forEach((o, i) => (o.visible = was[i]));
    this.farGroup.visible = false;
    b.mesh.visible = true;
    // from now on the frame draws only the near woods; the far ones live in the backdrop
    this.backdropOn = true;
    this.woodBark.visible = false;
    this.pineLeaves.visible = false;
    this.woodLeaves.count = Math.min(this.woodLeaves.count, this.woodNear);
    // a capture is a deliberate slow frame: don't let it count against the frame rate
    this.perf.since = 0;
    this.perf.frames = 0;
  }

  /** A split-rail fence round the back of the garden, between the lawn and the meadow. */
  private buildFence(k: Kit) {
    const parts: THREE.BufferGeometry[] = [];
    const R = 12.5,
      cz = -2.5;
    const n = 22;
    const r = new Rng(31);
    // the painting's fence: a straight split-rail line across behind the oak, turning toward the
    // visitor at the far sides
    const cp = this.opts.cp,
      F = SB.fence;
    const corners = [V(-F.half, 0, cp.z + F.front), V(-F.half, 0, cp.z + F.back), V(F.half, 0, cp.z + F.back), V(F.half, 0, cp.z + F.front)];
    const line: THREE.Vector3[] = [];
    for (let c = 0; c < 3; c++) {
      const a = corners[c],
        b = corners[c + 1];
      const m = Math.max(1, Math.round(a.distanceTo(b) / F.step));
      for (let i = 0; i < m; i++) line.push(a.clone().lerp(b, i / m).add(V(r.range(-0.05, 0.05), 0, r.range(-0.05, 0.05))));
    }
    line.push(corners[3]);
    const at = (u: number) => (this.sb ? line[Math.round(u)] : V(Math.cos(u) * R * 1.2, 0, Math.sin(u) * R + cz));
    const count = this.sb ? line.length - 1 : n;
    const ang = (i: number) => (this.sb ? i : Math.PI * (0.98 + (i / n) * 1.04));
    for (let i = 0; i <= count; i++) {
      const p = at(ang(i));
      const ph = this.sb ? F.postH : 1.05;
      const post = new THREE.BoxGeometry(this.sb ? 0.13 : 0.11, ph, this.sb ? 0.13 : 0.11);
      post.translate(p.x, ph / 2 - 0.03, p.z);
      post.rotateY(0);
      parts.push(post);
      if (i < count) {
        const q = at(ang(i + 1));
        const L = p.distanceTo(q);
        for (const y of this.sb ? F.rails : [0.42, 0.85]) {
          const rail = new THREE.CylinderGeometry(0.045, 0.05, L + 0.18, 7);
          rail.rotateZ(Math.PI / 2);
          rail.rotateY(-Math.atan2(q.z - p.z, q.x - p.x));
          rail.translate((p.x + q.x) / 2, y + r.range(-0.03, 0.03), (p.z + q.z) / 2);
          parts.push(rail);
        }
      }
    }
    const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()));
    const fence = new THREE.Mesh(geo, lit({ color: lin("#8a6a48"), gloss: 0.08, snowCap: 1, surface: "wood" }));
    fence.castShadow = true;
    this.scene.add(fence);
    void k;
  }

  /** Where the path bollards stand: staggered down the main path, and one at the side path's end. */
  private lampSpots() {
    const cp = this.opts.cp;
    // the painting has lanterns on the terrace only, no path lights
    if (this.sb) return [];
    const spots = ([
      [-1, 1.25],
      [1, 2.1],
      [-1, 3.6],
      [1, 4.4],
      [-1, 6.0],
      [1, 6.6],
    ] as const).map(([side, dz]) => {
      const z = cp.z + dz;
      return { x: pathCenter(z, cp) + side * (pathHalfWidth(z, cp) + 0.22), z };
    });
    const [, , bx, bz] = branchOf(cp);
    spots.push({ x: bx + 0.35, z: bz + 0.55 });
    return spots;
  }

  private uploadCanopy() {
    const c = this.canopy;
    const data = new Uint8Array(c.d.length);
    for (let i = 0; i < c.d.length; i++) data[i] = Math.min(255, Math.round((c.d[i] / 24) * 255));
    const tex = new THREE.Data3DTexture(data, c.nx, c.ny, c.nz);
    tex.format = THREE.RedFormat;
    tex.type = THREE.UnsignedByteType;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    U.uCanopy.value = tex;
    U.uCanopyLo.value.copy(c.lo);
    U.uCanopySize.value.set(c.nx * c.cell, c.ny * c.cell, c.nz * c.cell);
  }

  private leafMesh(leaves: Leaf[], size: number, tex: THREE.Texture, flexOf: (l: Leaf) => number, tall = false, map?: THREE.Texture, trans = 0.6) {
    const geo = sprayCardGeometry();
    const n = leaves.length;
    const visAo = new Float32Array(n * 2).fill(1);
    const meta = new Float32Array(n * 4);
    const mesh = new THREE.InstancedMesh(geo, lit({ leaf: true, alphaMap: tex, map, trans, gloss: 0.08, snowCap: 0.6 }), n);
    const m = new THREE.Matrix4(),
      X = new THREE.Vector3(),
      Y = new THREE.Vector3(),
      Z = new THREE.Vector3();
    leaves.forEach((l, i) => {
      const s = size * l.size;
      Z.copy(l.n);
      Y.copy(l.u);
      X.crossVectors(Y, Z).normalize();
      m.makeBasis(X.multiplyScalar(tall ? s * 1.25 : s), Y.multiplyScalar(tall ? s * 2 : s), Z);
      m.setPosition(l.p);
      mesh.setMatrixAt(i, m);
      meta.set([l.hue, l.size, flexOf(l), l.hue * 6.28 + l.p.x * 0.7 + l.p.z * 0.3], i * 4);
    });
    geo.setAttribute("aVisAo", new THREE.InstancedBufferAttribute(visAo, 2));
    geo.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(meta, 4));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    return mesh;
  }

  private buildGrass() {
    // one blade: a tapered strip, darker at the root
    const seg = this.low ? 2 : 3;
    const pos: number[] = [],
      col: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const y = i / seg,
        w = 0.5 * (1 - y) + 0.04;
      // blades arch over a little as they rise
      const bendZ = 0.28 * y * y;
      pos.push(-w, y, bendZ, w, y, bendZ);
      const k = 0.62 + 0.6 * y;
      col.push(k, k, k, k, k, k);
      if (i < seg) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(new Array((seg + 1) * 2).fill(0).flatMap(() => [0, 0.8, 0.6]), 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((seg + 1) * 4).fill(0), 2));
    geo.setIndex(idx);
    const N = this.low ? 26000 : 52000;
    const mat = lit({ grass: true, vertexColors: true, trans: 0.45, gloss: 0.1, snowCap: 0.3 });
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    const visAo = new Float32Array(N * 2);
    const meta = new Float32Array(N * 4);
    this.grassXZ = new Float32Array(N * 2);
    const r = new Rng(99);
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      sc = new THREE.Vector3(),
      p = new THREE.Vector3(),
      e = new THREE.Euler();
    const sun = MOODS.day.sunDir;
    let n = 0;
    const cp = this.opts.cp;
    while (n < N) {
      // denser near the garden, thinning outward
      const rad = 16 * Math.pow(r.next(), 0.75),
        a = r.range(0, Math.PI * 2);
      const x = Math.cos(a) * rad,
        z = Math.sin(a) * rad * 1.1 + 0.5;
      // the lawn thins out as it reaches the paths and creeps in over their outer stones
      const dP = pathDist(x, z, cp);
      if (dP < -0.14 || (dP < 0.14 && r.next() > 0.15 + 0.85 * smooth(-0.14, 0.14, dP))) continue;
      if (Math.hypot(x - cp.x, z - cp.z) < 0.7) continue;
      // no lawn inside the ring of boulders: that is a planted bed
      if (((x - cp.x) / 3.15) ** 2 + ((z - cp.z + 1.45) / 1.72) ** 2 < 0.8) continue;
      if (Math.hypot(x - this.trunk.x, z - this.trunk.z) < (this.opts.tree !== "oak" ? 1.6 : 0.75)) continue;
      const patch = Math.sin(x * 0.7) * 0.5 + 0.5;
      const h = r.range(0.07, 0.16) * (0.8 + 0.5 * patch) * (0.75 + 0.35 * smooth(3, 9, Math.hypot(x - cp.x, z - cp.z))) * (0.65 + 0.35 * smooth(-0.14, 0.25, dP));
      p.set(x, 0, z);
      e.set(r.range(-0.15, 0.15), r.range(0, Math.PI), r.range(-0.15, 0.15));
      q.setFromEuler(e);
      sc.set(r.range(0.026, 0.038), h, 1);
      m.compose(p, q, sc);
      mesh.setMatrixAt(n, m);
      const hue = r.next();
      // a fresh yellow-green lawn, some blades sunnier than others
      mesh.setColorAt(n, new THREE.Color(mix(0.075, 0.15, hue), mix(0.12, 0.165, hue), mix(0.02, 0.028, hue)));
      visAo[n * 2] = this.canopy.trans(V(x, h * 0.6, z), sun);
      visAo[n * 2 + 1] = 1;
      this.grassXZ[n * 2] = x;
      this.grassXZ[n * 2 + 1] = z;
      meta.set([hue, 1, 0.22, r.range(0, 6.28)], n * 4);
      n++;
    }
    geo.setAttribute("aVisAo", new THREE.InstancedBufferAttribute(visAo, 2));
    geo.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(meta, 4));
    mesh.frustumCulled = false;
    this.grass = mesh;
    this.grassTotal = N;
    this.scene.add(mesh);

    // wildflowers in drifts
    const F = this.low ? 900 : 2600;
    const fm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lit({ trans: 0.4, canopy: false }), F);
    const hues = [lin("#f2efe6"), lin("#e8b52a"), lin("#8a6fc4"), lin("#d9607a")];
    let f = 0;
    while (f < F) {
      const rad = 14 * Math.sqrt(r.next()),
        a = r.range(0, Math.PI * 2);
      const x = Math.cos(a) * rad,
        z = Math.sin(a) * rad + 1;
      if (Math.abs(x - pathCenter(z, cp)) < 1 && z > cp.z) continue;
      if (Math.sin(x * 0.25 + 4) * Math.cos(z * 0.3) < 0.25) continue;
      const c = hues[f % 4];
      m.compose(V(x, r.range(0.12, 0.3), z), q.identity(), sc.setScalar(r.range(0.009, 0.014)));
      fm.setMatrixAt(f, m);
      fm.setColorAt(f, new THREE.Color(c[0], c[1], c[2]));
      f++;
    }
    fm.frustumCulled = false;
    this.flowers = fm;
    this.scene.add(fm);
  }

  /** Sun visibility and sky occlusion for every leaf, from the crown's leaf volume. */
  private bakeLeafLight() {
    const sun = this.moodTarget.sunDir;
    const bake = (mesh: THREE.InstancedMesh, leaves: Leaf[], canopyLit: boolean) => {
      const a = mesh.geometry.getAttribute("aVisAo") as THREE.InstancedBufferAttribute;
      leaves.forEach((l, i) => {
        if (canopyLit) a.setXY(i, this.canopy.trans(l.p, sun), this.canopy.ao(l.p));
        else {
          const side = smooth(-0.35, 0.55, l.n.dot(sun));
          a.setXY(i, side * (0.55 + 0.45 * l.hue), 0.7);
        }
      });
      a.needsUpdate = true;
    };
    this.bakeShade(sun);
    bake(this.oakLeaves, this.leafData, true);
    // the painting's crown: each leaf mass lit on its sunny side and shaded below, and only gently
    // darkened by the masses between it and the sun, so the crown reads as bright rounded clumps
    if (this.sb) {
      const a = this.oakLeaves.geometry.getAttribute("aVisAo") as THREE.InstancedBufferAttribute;
      const d = new THREE.Vector3();
      this.leafData.forEach((l, i) => {
        if (!l.c || !l.R) return;
        d.subVectors(l.p, l.c);
        const r = Math.min(1, d.length() / l.R);
        d.normalize();
        const toSun = smooth(-0.6, 0.8, d.dot(sun));
        const outer = smooth(0.3, 0.95, r);
        const up = 0.5 + 0.5 * d.y;
        const side = smooth(-0.35, 0.55, l.n.dot(sun));
        const deep = 0.45 + 0.55 * this.canopy.trans(l.p, sun);
        a.setXY(i, (0.2 + 0.8 * side) * (0.12 + 0.88 * toSun) * (0.3 + 0.7 * outer) * deep, (0.25 + 0.75 * outer) * (0.45 + 0.55 * up));
      });
      a.needsUpdate = true;
    }
    bake(this.woodLeaves, this.woodData.map((w) => w.l), false);
    // the woods' crowns shade themselves: leaves deep inside, underneath, or on the side away
    // from the sun get little light, so a crown reads as a rounded mass, not a pale flat sheet
    {
      const a = this.woodLeaves.geometry.getAttribute("aVisAo") as THREE.InstancedBufferAttribute;
      const d = new THREE.Vector3();
      this.woodData.forEach((w, i) => {
        if (!w.c || !w.R) return;
        d.subVectors(w.l.p, w.c);
        const r = Math.min(1, d.length() / w.R);
        d.normalize();
        const toSun = smooth(-0.55, 0.85, d.dot(sun));
        const outer = smooth(0.25, 0.95, r);
        const up = 0.5 + 0.5 * d.y;
        const side = smooth(-0.35, 0.55, w.l.n.dot(sun));
        // blossom is pale and thin: light shows through it, so it never goes dark like a leafy crown
        if (w.sp === "white" || w.sp === "pink") a.setXY(i, (0.35 + 0.65 * side) * (0.45 + 0.55 * toSun) * (0.6 + 0.4 * outer), (0.6 + 0.4 * outer) * (0.75 + 0.25 * up));
        else a.setXY(i, side * (0.12 + 0.88 * toSun) * (0.25 + 0.75 * outer), (0.3 + 0.7 * outer) * (0.55 + 0.45 * up));
      });
      a.needsUpdate = true;
    }
    bake(this.pineLeaves, this.pineData, false);
    bake(this.bedShrubs, this.beds.shrubs, true);
    bake(this.bedFlorets, this.beds.florets, true);
    bake(this.bedDaisies, this.beds.daisies, true);
    // grass under the crown
    const g = this.grass.geometry.getAttribute("aVisAo") as THREE.InstancedBufferAttribute;
    const m = new THREE.Matrix4(),
      p = new THREE.Vector3();
    for (let i = 0; i < this.grassTotal; i++) {
      this.grass.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      if (Math.hypot(p.x - this.trunk.x, p.z - this.trunk.z) > (this.opts.tree !== "oak" ? 14 : 12)) {
        g.setX(i, 1);
        continue;
      }
      p.y = 0.12;
      g.setX(i, this.canopy.trans(p, sun));
    }
    g.needsUpdate = true;
  }

  /**
   * Where the birthday lights hang: garlands slung between neighbouring big limbs on the side
   * facing the visitor, each fixed just under the bark partway along the limb, so they follow
   * whichever tree is standing there.
   */
  private garlandSpans(segs: Seg[]) {
    const T = this.trunk;
    const spans: [THREE.Vector3, THREE.Vector3, number][] = [];
    // two rings: one hung from the outer reach of the limbs, one closer in and a little lower
    for (const [piece, maxD] of [
      [3, 9.5],
      [1, 6],
    ] as const) {
      const pts: { p: THREE.Vector3; a: number }[] = [];
      for (const sg of segs) {
        if (sg.depth !== 1 || sg.k !== piece) continue;
        const p = sg.b.clone();
        p.y -= sg.rb + 0.06;
        if (p.y < 2.3 || p.y > 7.5) continue;
        // limbs on the visitor's side of the trunk, and a little round the sides
        if (p.z < T.z - 1.5) continue;
        pts.push({ p, a: Math.atan2(p.z - T.z, p.x - T.x) });
      }
      pts.sort((u, v) => u.a - v.a);
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i].p,
          b = pts[i + 1].p;
        const d = a.distanceTo(b);
        if (d < 1.2 || d > maxD) continue;
        spans.push([a, b, 0.35 + d * 0.1]);
      }
    }
    if (!spans.length) spans.push([V(T.x - 3, 4.2, T.z + 3), V(T.x + 3, 4.2, T.z + 3), 0.9]);
    return spans;
  }

  private aoTex: THREE.DataTexture | null = null;
  /** The soft dark that every gift leaves on the grass, drawn once into a map, not per pixel. */
  private bakeContactShade(blobs: [number, number, number, number][]) {
    const N = 256,
      x0 = -12,
      z0 = -11,
      W = 24,
      D = 24;
    const data = this.aoTex ? (this.aoTex.image.data as Uint8Array) : new Uint8Array(N * N);
    data.fill(255);
    for (const [bx, bz, br, bw] of blobs) {
      const R = br * 2.2;
      const i0 = Math.max(0, Math.floor(((bx - R - x0) / W) * N)),
        i1 = Math.min(N - 1, Math.ceil(((bx + R - x0) / W) * N));
      const j0 = Math.max(0, Math.floor(((bz - R - z0) / D) * N)),
        j1 = Math.min(N - 1, Math.ceil(((bz + R - z0) / D) * N));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = x0 + ((i + 0.5) / N) * W,
            z = z0 + ((j + 0.5) / N) * D;
          const d = Math.hypot(x - bx, z - bz) / br;
          // a soft wide shade and a tight dark core right where the thing touches the ground
          const k = (1 - bw * Math.exp(-d * d * 2)) * (1 - Math.min(0.85, bw * 1.3) * Math.exp(-d * d * 9));
          data[j * N + i] = Math.round(data[j * N + i] * k);
        }
    }
    if (!this.aoTex) {
      this.aoTex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
      this.aoTex.minFilter = this.aoTex.magFilter = THREE.LinearFilter;
      this.aoTex.unpackAlignment = 1;
      this.groundMat.uniforms.uAoMap.value = this.aoTex;
      (this.groundMat.uniforms.uAoRect.value as THREE.Vector4).set(x0, z0, W, D);
    }
    this.aoTex.needsUpdate = true;
  }

  private shadeTex: THREE.DataTexture | null = null;
  private shadowRT!: THREE.WebGLRenderTarget;
  private shadowCam = new THREE.OrthographicCamera(-15, 15, 15, -15, 1, 140);
  private shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false });
  private shadowDirty = true;
  private shadowSun = new THREE.Vector3();
  private setupShadows() {
    const S = this.low ? 1024 : 2048;
    const depth = new THREE.DepthTexture(S, S);
    depth.type = THREE.UnsignedIntType;
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(S, S, { depthTexture: depth, depthBuffer: true, type: THREE.UnsignedByteType });
    this.shadowCam.layers.set(1);
    U.uShadowMap.value = depth;
    U.uShadowTexel.value = 1 / S;
    U.uShadowOn.value = 1;
  }
  /** Draws every solid thing as seen from the sun. Only when the sun moves or the garden changes. */
  private renderShadow() {
    const sun = this.moodNow.sunDir;
    if (!this.shadowDirty && sun.distanceToSquared(this.shadowSun) < 1e-7) return;
    this.shadowSun.copy(sun);
    this.shadowDirty = false;
    // the light never comes from below the horizon, or the shadows would run up into the sky
    const dir = V(sun.x, Math.max(0.12, sun.y), sun.z).normalize();
    const centre = V(0, 1.5, -3);
    this.shadowCam.position.copy(centre).addScaledVector(dir, 60);
    this.shadowCam.up.set(0, 1, 0);
    this.shadowCam.lookAt(centre);
    this.shadowCam.updateMatrixWorld();
    this.shadowCam.updateProjectionMatrix();
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    U.uShadowMat.value.copy(bias).multiply(this.shadowCam.projectionMatrix).multiply(this.shadowCam.matrixWorldInverse);
    const prevOverride = this.scene.overrideMaterial;
    this.scene.overrideMaterial = this.shadowMat;
    this.renderer.setRenderTarget(this.shadowRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.shadowCam);
    this.renderer.setRenderTarget(null);
    this.scene.overrideMaterial = prevOverride;
  }
  /** Solid lit meshes of the gifts and fixtures cast shadows; glows, flames and halos do not. */
  private markCasters() {
    for (const b of this.allBuilt())
      b.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const u = (m.material as THREE.ShaderMaterial).uniforms;
        if (u && u.uSunDir && !u.uC) o.layers.enable(1);
      });
    this.shadowDirty = true;
  }
  /** The crown's shadow on the ground for the current sun, so pixels look it up instead of marching. */
  private bakeShade(sun: THREE.Vector3) {
    const N = this.low ? 128 : 192;
    const x0 = -24,
      z0 = -34,
      W = 48,
      D = 52;
    const data = this.shadeTex ? (this.shadeTex.image.data as Uint8Array) : new Uint8Array(N * N);
    const p = new THREE.Vector3();
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        p.set(x0 + ((i + 0.5) / N) * W, 0.05, z0 + ((j + 0.5) / N) * D);
        data[j * N + i] = Math.round(this.canopy.trans(p, sun) * 255);
      }
    if (!this.shadeTex) {
      this.shadeTex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
      this.shadeTex.minFilter = this.shadeTex.magFilter = THREE.LinearFilter;
      this.shadeTex.unpackAlignment = 1;
      U.uShade.value = this.shadeTex;
      U.uShadeRect.value.set(x0, z0, W, D);
    }
    this.shadeTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- public controls
  setMood(m: Mood) {
    this.opts.mood = m;
    this.moodTarget = MOODS[m];
    this.bakeLeafLight();
    // follow the light as it eases to the new mood
    if (this.backdrop) this.scheduleBackdrop([0.2, 2.6]);
    // follow the light as it eases to the new mood
    
  }
  /** The stone oval round the oak, the shrubs and flowers inside it and the beds by the stone. */
  /**
   * The built parts of the painting's garden that are not plants: the raised bed's soil inside
   * the ring wall, a dark core behind the wall's stones, the stone terrace's slab and the rose
   * arch's timber frame.
   */
  private buildStorybook() {
    const cp = this.opts.cp,
      T = this.trunk;
    const soil = lit({ color: [0.045, 0.036, 0.024], gloss: 0.04, surface: "rough" });
    // the bed: soil at the bed's height, filling the oval and stopping at the niche
    {
      const sh = new THREE.Shape();
      const ring = ringWallLine(0.08);
      ring.forEach(([x, z], i) => (i ? sh.lineTo(T.x + x * 0.97, -(T.z + z * 0.97)) : sh.moveTo(T.x + x * 0.97, -(T.z + z * 0.97))));
      for (const [x, z] of nicheCurve(-1)) sh.lineTo(cp.x + x, -(cp.z + z));
      for (const [x, z] of nicheCurve(1).reverse()) sh.lineTo(cp.x + x, -(cp.z + z));
      const g = new THREE.ExtrudeGeometry(sh, { depth: SB.bedY, bevelEnabled: false, curveSegments: 4 });
      g.rotateX(-Math.PI / 2);
      const bed = new THREE.Mesh(g, soil);
      this.scene.add(bed);
    }
    // a dark core just inside the wall's faces, so chinks between stones never show daylight
    {
      const core = lit({ color: [0.06, 0.055, 0.045], gloss: 0.05, side: THREE.DoubleSide, surface: "stone" });
      const lines: [number, number][][] = [
        ringWallLine(0.1).map(([x, z]) => [T.x + x * 0.985, T.z + z * 0.985]),
        nicheCurve(-1).map(([x, z]) => [cp.x + x, cp.z + z]),
        nicheCurve(1).map(([x, z]) => [cp.x + x, cp.z + z]),
      ];
      for (const line of lines) {
        const pos: number[] = [];
        for (let i = 0; i + 1 < line.length; i++) {
          const [ax, az] = line[i],
            [bx, bz] = line[i + 1];
          pos.push(ax, 0, az, bx, 0, bz, bx, SB.wallH - 0.08, bz, ax, 0, az, bx, SB.wallH - 0.08, bz, ax, SB.wallH - 0.08, az);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        this.scene.add(new THREE.Mesh(g, core));
      }
    }
    // the terrace's slab under its flags
    {
      const sh = new THREE.Shape();
      terraceOutline().forEach(([x, z], i) => (i ? sh.lineTo(cp.x + x, -(cp.z + z)) : sh.moveTo(cp.x + x, -(cp.z + z))));
      const g = new THREE.ExtrudeGeometry(sh, { depth: SB.terrace.h - 0.02, bevelEnabled: false, curveSegments: 4 });
      g.rotateX(-Math.PI / 2);
      const slab = new THREE.Mesh(g, lit({ color: [0.16, 0.145, 0.12], gloss: 0.1, surface: "stone" }));
      slab.layers.enable(1);
      this.scene.add(slab);
    }
    // the rose arch: two pairs of square posts, a round top, and trellis panels on the sides
    {
      const A = SB.arch;
      const parts: THREE.BufferGeometry[] = [];
      const R0 = A.w / 2,
        legH = A.h - R0;
      for (const f of [-A.d / 2, A.d / 2]) {
        for (const sd of [-R0, R0]) {
          const p = new THREE.BoxGeometry(0.12, legH, 0.12);
          p.translate(sd, legH / 2, f);
          parts.push(p);
        }
        const top = new THREE.TorusGeometry(R0, 0.06, 6, 24, Math.PI);
        top.translate(0, legH, f);
        parts.push(top);
      }
      // cross bars over the top and the trellis on each side
      for (let i = 0; i <= 6; i++) {
        const u = (i / 6) * Math.PI;
        const b = new THREE.BoxGeometry(0.05, 0.05, A.d + 0.1);
        b.translate(Math.cos(u) * R0, legH + Math.sin(u) * R0, 0);
        parts.push(b);
      }
      for (const sd of [-R0, R0])
        for (let y = 0.1; y < legH; y += 0.2) {
          // a diamond trellis between the posts on each side
          for (const tilt of [-0.7, 0.7]) {
            const b = new THREE.BoxGeometry(0.03, 0.03, 0.3);
            b.rotateX(tilt);
            for (let f = -A.d / 2 + 0.12; f < A.d / 2; f += 0.24) {
              const c = b.clone();
              c.translate(sd, y + 0.1, f);
              parts.push(c);
            }
          }
        }
      const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()));
      const arch = new THREE.Mesh(geo, lit({ color: lin("#7a5b3c"), gloss: 0.08, surface: "wood" }));
      arch.position.set(cp.x + A.x, 0, cp.z + A.z);
      arch.rotation.y = SB.faceRot;
      arch.layers.enable(1);
      this.scene.add(arch);
    }
  }

  private buildBeds() {
    const cp = this.opts.cp;
    const posts = this.lampSpots();
    const bath = this.opts.gifts?.find((g) => g.kind === "birdbath") ?? { x: cp.x + 3.3, z: cp.z + 2.5 };
    const path = { centre: (z: number) => pathCenter(z, cp), halfWidth: (z: number) => pathHalfWidth(z, cp), branch: branchOf(cp) };
    const plan = (this.beds = planBeds(this.trunk, cp, this.low, path, posts, bath, this.sb));
    const colour = (mesh: THREE.InstancedMesh, cols: [number, number, number][]) => {
      const c = new THREE.Color();
      cols.forEach((v, i) => mesh.setColorAt(i, c.setRGB(v[0], v[1], v[2])));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    this.bedShrubs = this.leafMesh(plan.shrubs, this.sb ? 0.22 : 0.36, shrubSprayTexture(), () => 0.04);
    colour(this.bedShrubs, plan.shrubCol);
    const floret = blossomTextures("floret"),
      daisy = blossomTextures("daisy");
    this.bedFlorets = this.leafMesh(plan.florets, 1, floret.alpha, () => 0.05, false, floret.color, 0.45);
    colour(this.bedFlorets, plan.floretCol);
    // black-eyed susans share the daisy card, tinted gold
    this.bedDaisies = this.leafMesh(plan.daisies.concat(plan.eyes), 1, daisy.alpha, () => 0.06, false, daisy.color, 0.4);
    colour(this.bedDaisies, plan.daisyCol.concat(plan.eyeCol));
    const stones = new THREE.InstancedMesh(scannedBoulderGeometry(), lit({ gloss: 0.22, snowCap: 0.9, surface: "stone" }), plan.stones.length);
    plan.stones.forEach((m, i) => stones.setMatrixAt(i, m));
    colour(stones, plan.stoneCol);
    stones.frustumCulled = false;
    stones.layers.enable(1);
    this.bedStones = stones;
    this.scene.add(this.bedShrubs, this.bedFlorets, this.bedDaisies, stones);
    if (this.sb) this.buildStorybook();
    // a dark rubble core behind the wall's faces: where two stones leave a chink, it shows earth
    // and shadow, never daylight
    else {
      const tr = this.trunk;
      const WR = Math.max(3.2, Math.hypot(cp.x - tr.x, cp.z - tr.z) + 0.75);
      const front = Math.atan2(cp.z - tr.z, cp.x - tr.x);
      const gap = 0.75 / WR;
      const u0 = front + gap,
        u1 = front + Math.PI * 2 - gap;
      const coreMat = lit({ color: [0.07, 0.065, 0.055], gloss: 0.05, side: THREE.DoubleSide, surface: "stone" });
      for (const rr of [WR - 0.1, WR + 0.1]) {
        const g = new THREE.CylinderGeometry(rr, rr, 0.44, 120, 1, true, Math.PI / 2 - u1, u1 - u0);
        const core = new THREE.Mesh(g, coreMat);
        core.position.set(tr.x, 0.17, tr.z);
        this.scene.add(core);
      }
    }
    void this.placeModels(plan.stones);
    // tussocks of fine grass along the path, at the stone's foot and round the lamp posts
    const tufts = new THREE.InstancedMesh(
      tuftGeometry(),
      lit({ color: lin("#5c7a2c"), vertexColors: true, flex: 0.5, side: THREE.DoubleSide, gloss: 0.06, trans: 0.45, snowCap: 0.5, surface: "none" }),
      plan.tufts.length,
    );
    const tm = new THREE.Matrix4(),
      tq = new THREE.Quaternion();
    plan.tufts.forEach(([x, z, h, sp, rot], i) => {
      tq.setFromAxisAngle(V(0, 1, 0), rot);
      tm.compose(V(x, -0.01, z), tq, V(sp, h, sp));
      tufts.setMatrixAt(i, tm);
    });
    tufts.frustumCulled = false;
    this.bedTufts = tufts;
    this.scene.add(tufts);
  }

  setSeason(s: Season) {
    if (this.backdrop) this.scheduleBackdrop([0.05, 0.8]);
    this.opts.season = s;
    const pal = LEAF_COLOURS[s];
    const r = new Rng(31);
    const col = new THREE.Color();
    const paint = (mesh: THREE.InstancedMesh, leaves: Leaf[], dim = 1) => {
      leaves.forEach((l, i) => {
        const pair = pal[Math.floor(r.next() * pal.length)];
        const a = lin(pair[0]),
          b = lin(pair[1]);
        col.setRGB(mix(a[0], b[0], l.hue) * dim, mix(a[1], b[1], l.hue) * dim, mix(a[2], b[2], l.hue) * dim);
        mesh.setColorAt(i, col);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    paint(this.oakLeaves, this.leafData);
    paint(this.woodLeaves, this.woodData.map((w) => w.l), this.sb ? 0.62 : 0.72);
    // the blossom trees, in flower from spring through summer
    if (s === "spring" || s === "summer") {
      const W = lin(this.sb ? "#fbf3f1" : "#f4efe6"),
        P = lin(this.sb ? "#f6b3c4" : "#ec98b8");
      this.woodData.forEach((w, i) => {
        if (w.sp !== "white" && w.sp !== "pink") return;
        const c = w.sp === "pink" ? P : W;
        const leafy = r.next() < 0.08;
        const t = 0.8 + 0.35 * w.l.hue;
        if (leafy) col.setRGB(0.09, 0.14, 0.04);
        else col.setRGB(c[0] * t, c[1] * t, c[2] * t);
        this.woodLeaves.setColorAt(i, col);
      });
      if (this.woodLeaves.instanceColor) this.woodLeaves.instanceColor.needsUpdate = true;
    }
    // bare in winter, but keep a few dry leaves clinging on
    this.oakLeaves.count = Math.floor(this.leafData.length * this.leafFrac);
    this.woodLeaves.count = this.backdropOn ? this.woodNear : this.woodData.length;
    U.uSnow.value = s === "winter" ? 1 : 0;
    this.groundMat.uniforms.uFallen.value = s === "autumn" ? 0.8 : 0;
    const lawn = s === "spring" ? ["#3d6b1f", "#6d8f2a"] : s === "summer" ? ["#566f2e", "#8a9a48"] : s === "autumn" ? ["#4a5a22", "#7f7230"] : ["#4a5240", "#6a6a58"];
    const a = lin(lawn[0]),
      b = lin(lawn[1]);
    // the soil and thatch between blades: close to the grass's own shade, so gaps never read as black
    (this.groundMat.uniforms.uLawn.value as THREE.Color).setRGB(a[0] * 0.78, a[1] * 0.78, a[2] * 0.72);
    (this.groundMat.uniforms.uLawnDry.value as THREE.Color).setRGB(b[0] * 0.78, b[1] * 0.78, b[2] * 0.72);
    // the garden floor is a carpet of moss now; the blades stay built but hidden
    this.grass.visible = false;
    this.flowers.visible = s === "spring" || s === "summer";
    // the borders flower from spring into autumn; in winter only the shrubs, under snow
    this.bedFlorets.visible = this.bedDaisies.visible = s !== "winter";
    // no spiky grass anywhere: the tussocks are hidden along with the lawn blades
    this.bedTufts.visible = false;
  }
  setCenterpiece(id: CenterpieceId, name: string, cp: { x: number; z: number; face: Facing }) {
    if (this.cpBuilt) this.scene.remove(this.cpBuilt.group);
    // in the painting's garden the stone has one place, in the wall's niche
    if (this.sb) cp = { x: 0, z: TREE.z - 1.2 + SB.trunkBack, face: "front" };
    this.opts.cp = cp;
    this.cpBuilt = buildCenterpiece(this.kit, id, name, cp.x, cp.z, FACING[cp.face]);
    if (this.sb && id === "headstone") {
      // the painting's stone: taller than it is wide, 0.73 m across and 0.93 m high
      const g = this.cpBuilt.group;
      const box = new THREE.Box3().setFromObject(g);
      const sz = box.getSize(V(0, 0, 0));
      g.scale.set((g.scale.x * 0.73) / Math.max(0.1, sz.x), (g.scale.y * 0.93) / Math.max(0.1, sz.y), g.scale.z);
    }
    this.scene.add(this.cpBuilt.group);
    (this.groundMat.uniforms.uCp.value as THREE.Vector3).set(cp.x, cp.z, 0);
    (this.groundMat.uniforms.uBranch.value as THREE.Vector4).set(...branchOf(cp));
    (this.groundMat.uniforms.uRing.value as THREE.Vector3).set(this.trunk.x, this.trunk.z, this.sb ? 0 : Math.max(3.2, Math.hypot(cp.x - this.trunk.x, cp.z - this.trunk.z) + 0.75));
    this.refreshLights();
  }
  setGifts(list: GiftSpec[]) {
    const keep = new Set(list.map((g) => g.id));
    for (const [id, b] of this.giftBuilt) {
      if (!keep.has(id)) {
        this.scene.remove(b.group);
        this.giftBuilt.delete(id);
      }
    }
    for (const g of list) {
      if (this.giftBuilt.has(g.id)) continue;
      const b = buildGift(this.kit, g);
      const cp = this.opts.cp;
      if (this.sb && onTerrace(g.x - cp.x, g.z - cp.z)) b.group.position.y += SB.terrace.h;
      this.giftBuilt.set(g.id, b);
      this.scene.add(b.group);
      // gifts left while someone watches arrive gently: they rise out of the grass and settle
      if (this.giftsShown) {
        this.arrivals.push({ g: b.group, s: b.group.scale.x, t: 0 });
        b.group.scale.setScalar(0.001);
      }
    }
    this.giftsShown = true;
    this.opts.gifts = list;
    const butterflyHomes = list.filter((g) => g.kind === "butterflies").map((g) => ({ x: g.x, z: g.z, count: 4 }));
    this.butterflies.set(butterflyHomes, 5);
    this.skyLanterns.set(list.filter((g) => g.kind === "lantern").map((g) => ({ x: g.x, z: g.z })));
    this.rainbowTarget = list.some((g) => g.kind === "rainbow") ? 1 : 0;
    this.refreshLights();
  }
  setOccasion(o: Occasion) {
    this.opts.occasion = o;
    for (const b of this.occasionBuilt) this.scene.remove(b.group);
    this.occasionBuilt = [];
    const cp = this.opts.cp;
    if (o === "anniversary") {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.35;
        const b = buildGift(this.kit, { id: "ring" + i, kind: "candle", x: cp.x + Math.cos(a) * 1.25, z: cp.z + 0.15 + Math.sin(a) * 0.85 });
        this.occasionBuilt.push(b);
        this.scene.add(b.group);
      }
    }
    if (o === "birthday") {
      const b = buildGift(this.kit, { id: "bday-cake", kind: "cake", x: cp.x - 1.05, z: cp.z + 0.65 });
      this.occasionBuilt.push(b);
      this.scene.add(b.group);
    }
    this.stringLights.group.visible = o === "birthday";
    this.refreshLights();
  }
  setRain(v: number) {
    this.opts.rain = v;
  }
  setVisitors(n: number) {
    this.opts.visitors = n;
    this.presence.set(n);
  }
  resetView() {
    this.camera.position.copy(this.homePos());
    this.controls.target.copy(this.homeTarget());
    this.controls.update();
  }
  /** On a tall phone screen the same view would crop the beds, so step back and up a little. */
  private homePos() {
    const a = this.camera.aspect;
    const back = a < 1 ? (1 - a) * 7 : 0;
    if (this.sb) {
      // where the painter stood: eye height, looking level at the oak
      const cp = this.opts.cp;
      return V(cp.x, SB.eye + back * 0.12, cp.z + SB.camBack + back);
    }
    return V(HOME_POS[0], HOME_POS[1] + back * 0.12, HOME_POS[2] + back);
  }
  private homeTarget() {
    if (this.sb) {
      const cp = this.opts.cp;
      return V(cp.x, SB.eye + 0.08, cp.z - SB.trunkBack);
    }
    return V(...HOME_TARGET);
  }

  /** Start placing a gift: a faint copy follows the pointer on the lawn until confirmed. */
  startPlacing(kind: GiftKind, variant?: FlowerVariant | null) {
    this.stopPlacing();
    this.ghostSpec = { id: "ghost", kind, variant, x: 0, z: 2, rot: 0, growth: 1 };
    this.ghost = buildGift(this.kit, this.ghostSpec);
    this.ghost.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.renderOrder = 5;
    });
    this.scene.add(this.ghost.group);
  }
  rotateGhost(d: number) {
    if (this.ghost) this.ghost.group.rotation.y += d;
  }
  ghostState() {
    if (!this.ghost) return null;
    return { x: this.ghost.group.position.x, z: this.ghost.group.position.z, rot: this.ghost.group.rotation.y };
  }
  stopPlacing() {
    if (this.ghost) this.scene.remove(this.ghost.group);
    this.ghost = null;
    this.ghostSpec = null;
  }
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private groundHit(e: PointerEvent | MouseEvent) {
    const c = this.renderer.domElement;
    const rect = c.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, hit)) return null;
    hit.x = Math.max(-GARDEN_BOUNDS.x, Math.min(GARDEN_BOUNDS.x, hit.x));
    hit.z = Math.max(GARDEN_BOUNDS.zMin, Math.min(GARDEN_BOUNDS.zMax, hit.z));
    return hit;
  }
  private onMove = (e: PointerEvent) => {
    if (!this.ghost) return;
    const h = this.groundHit(e);
    if (h) this.ghost.group.position.set(h.x, 0, h.z);
  };
  private onClick = (e: MouseEvent) => {
    if (!this.ghost) return;
    const h = this.groundHit(e);
    if (h) {
      this.ghost.group.position.set(h.x, 0, h.z);
      this.onPlace?.(h.x, h.z);
    }
  };

  // ---------------------------------------------------------------- lights
  private allBuilt() {
    return [...this.fixed, ...(this.cpBuilt ? [this.cpBuilt] : []), ...this.giftBuilt.values(), ...this.occasionBuilt];
  }
  private refreshLights() {
    const lamps = this.allBuilt().flatMap((b) => b.lamps);
    if (this.opts.occasion === "birthday" && this.stringLights) for (const p of this.stringLights.lampPoints) lamps.push({ pos: p, color: new THREE.Color(1, 0.75, 0.45).multiplyScalar(0.5), rad: 0.8 });
    const t = this.controls.target;
    const score = (l: (typeof lamps)[number]) => (l.color.r + l.color.g) / (1 + l.pos.distanceTo(t) * 0.15);
    lamps.sort((a, b) => score(b) - score(a));
    const n = Math.min(MAX_LAMPS, lamps.length);
    for (let i = 0; i < MAX_LAMPS; i++) {
      if (i < n) {
        U.uLampPos.value[i].set(lamps[i].pos.x, lamps[i].pos.y, lamps[i].pos.z, lamps[i].rad);
        (U.uLampCol.value[i] as THREE.Color).copy(lamps[i].color);
      } else (U.uLampCol.value[i] as THREE.Color).setRGB(0, 0, 0);
    }
    this.lampN = n;
    this.markCasters();
    U.uLampCount.value = n;
    this.lampBase = U.uLampCol.value.map((c) => (c as THREE.Color).clone());
    const blobs = this.allBuilt()
      .map((b) => b.blob)
      .filter(Boolean) as [number, number, number, number][];
    // shade baked into the ground once: along the foot of the ring wall, and round the oak's
    // roots where the crown and trunk keep the sky off
    if (this.beds) {
      const p = V(0, 0, 0),
        q = new THREE.Quaternion(),
        sc = V(0, 0, 0);
      for (const m of this.beds.stones) {
        m.decompose(p, q, sc);
        if (p.y < 0.12) blobs.push([p.x, p.z, sc.x * 0.55, 0.32]);
      }
    }
    blobs.push([this.trunk.x, this.trunk.z, 2.2, 0.45], [this.trunk.x, this.trunk.z, 3.6, 0.2]);
    this.bakeContactShade(blobs);
    // grass lies low round the resting place and under every gift, so they are never hidden
    const clears: [number, number, number, number][] = [];
    if (this.cpBuilt) clears.push([this.opts.cp.x, this.opts.cp.z, 1.7, 0.3]);
    for (const b of [...this.giftBuilt.values(), ...this.occasionBuilt]) {
      if (b.group.userData.post) continue; // grass grows right up to a post
      clears.push([b.group.position.x, b.group.position.z, 0.4 + 0.3 * b.group.scale.x, 0.22]);
    }
    if (this.beds) clears.push(...this.beds.clears);
    const keep = this.grass.geometry.getAttribute("aVisAo") as THREE.InstancedBufferAttribute;
    const xz = this.grassXZ;
    for (let i = 0; i < this.grassTotal; i++) {
      const x = xz[i * 2],
        z = xz[i * 2 + 1];
      let k = 1;
      for (const c of clears) {
        const dx = x - c[0],
          dz = z - c[1];
        const d2 = dx * dx + dz * dz;
        if (d2 > c[2] * c[2]) continue;
        k = Math.min(k, mix(c[3], 1, smooth(c[2] * 0.55, c[2], Math.sqrt(d2))));
      }
      keep.setY(i, k);
    }
    keep.needsUpdate = true;
  }
  private lampBase: THREE.Color[] = [];

  // ---------------------------------------------------------------- mood blending
  private applyMood(instant = false, dt = 0.016) {
    const a = this.moodNow,
      b = this.moodTarget;
    // eases over about two seconds whatever the frame rate
    const k = instant ? 1 : 1 - Math.exp(-dt * 2.2);
    const lerpArr = (x: number[], y: number[]) => x.forEach((v, i) => (x[i] = v + (y[i] - v) * k));
    a.sunDir.lerp(b.sunDir, k).normalize();
    for (const key of ["sunCol", "top", "horizon", "glow", "ambSky", "ambGround", "fog", "shadowTint", "lightTint"] as const) lerpArr(a[key], b[key]);
    for (const key of ["fogDens", "lampGain", "stars", "fireflies", "wet", "exposure", "clouds", "sat", "bloom", "day", "disc", "butterflies"] as const) a[key] += (b[key] - a[key]) * k;
    U.uSunDir.value.copy(a.sunDir);
    // the panorama is a daytime photograph: it fades out toward dusk and night
    U.uPanoMix.value = 0;
    U.uSunCol.value.setRGB(a.sunCol[0], a.sunCol[1], a.sunCol[2]);
    U.uSkyAmb.value.setRGB(a.ambSky[0], a.ambSky[1], a.ambSky[2]);
    U.uGroundAmb.value.setRGB(a.ambGround[0], a.ambGround[1], a.ambGround[2]);
    U.uFogCol.value.setRGB(a.fog[0], a.fog[1], a.fog[2]);
    U.uFogDens.value = a.fogDens;
    U.uWet.value = Math.max(a.wet, (this.opts.rain ?? 0) > 0 ? 1 : 0);
    const sm = this.sky.material as THREE.ShaderMaterial;
    sm.uniforms.uTop.value.setRGB(a.top[0], a.top[1], a.top[2]);
    sm.uniforms.uHorizon.value.setRGB(a.horizon[0], a.horizon[1], a.horizon[2]);
    sm.uniforms.uGlow.value.setRGB(a.glow[0], a.glow[1], a.glow[2]);
    sm.uniforms.uDisc.value.copy(a.day > 0.5 ? a.sunDir : V(a.sunDir.x, Math.max(0.12, a.sunDir.y), a.sunDir.z).normalize());
    sm.uniforms.uDiscSize.value = a.disc;
    sm.uniforms.uStars.value = a.stars;
    sm.uniforms.uClouds.value = a.clouds;
    sm.uniforms.uDay.value = a.day;
    sm.uniforms.uRainbow.value += (this.rainbowTarget * a.day - sm.uniforms.uRainbow.value) * k;
    const f = this.post.final.uniforms;
    f.uExposure.value = a.exposure;
    f.uShadow.value.set(a.shadowTint[0], a.shadowTint[1], a.shadowTint[2]);
    f.uLight.value.set(a.lightTint[0], a.lightTint[1], a.lightTint[2]);
    f.uSat.value = a.sat;
    this.post.strength = a.bloom * 0.8;
  }

  // ---------------------------------------------------------------- frame
  private resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth,
      h = c.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.post.setSize(Math.round(w * this.pr), Math.round(h * this.pr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.mirror.setSize(Math.round(w * this.pr * this.mirrorScale()), Math.round(h * this.pr * this.mirrorScale()));
  }
  private mirrorScale() {
    return this.low ? 0.25 : 0.35;
  }
  /**
   * Keeps the frame rate up. Steps down quickly when frames are slow and back up slowly when
   * there is room. Resolution goes first only while it is above native; then the reflection,
   * then some grass, and only last a little resolution, so the picture never turns blocky.
   */
  private level = 2;
  private leafFrac = 1;
  private levels() {
    const m = this.maxPR;
    // the oak's crown fills the screen, so thinning its sprays saves most; resolution below native
    // is the very last resort, because that is what makes the picture look cheap
    return [
      { pr: m, mirror: true, leaves: 1 },
      { pr: Math.min(m, 1.25), mirror: true, leaves: 1 },
      { pr: Math.min(m, 1), mirror: false, leaves: 1 },
      { pr: Math.min(m, 1), mirror: false, leaves: 1, msaa: 2 },
      { pr: Math.min(m, 1), mirror: false, leaves: 0.8, msaa: 2 },
      { pr: Math.min(m, 1), mirror: false, leaves: 0.65, msaa: 2 },
      { pr: Math.min(m, 0.9), mirror: false, leaves: 0.55, msaa: 2 },
      { pr: Math.min(m, 0.8), mirror: false, leaves: 0.5, msaa: 2 },
      { pr: Math.min(m, 0.7), mirror: false, leaves: 0.45, msaa: 0 },
    ];
  }
  private applyLevel(i: number) {
    const L = this.levels();
    this.level = Math.max(0, Math.min(L.length - 1, i));
    const q = L[this.level];
    this.leafFrac = q.leaves;
    if (this.oakLeaves) this.oakLeaves.count = Math.floor(this.leafData.length * this.leafFrac);
    this.post.setSamples(Math.min(this.low ? 2 : 4, "msaa" in q ? (q.msaa as number) : 4));
    if (Math.abs(q.pr - this.pr) > 0.01) {
      this.pr = q.pr;
      this.renderer.setPixelRatio(q.pr);
      this.resize();
    }
    this.stats.pr = Math.round(this.pr * 100) / 100;
    this.stats.level = this.level;
  }
  private adapt(now: number) {
    const p = this.perf;
    if (!p.since) p.since = now;
    p.frames++;
    const span = now - p.since;
    if (span < 1000) return;
    const fps = (p.frames * 1000) / span;
    p.frames = 0;
    p.since = now;
    this.stats.fps = Math.round(fps);
    if (fps < 50) {
      p.good = 0;
      this.applyLevel(this.level + (fps < 30 ? 2 : 1));
    } else if (fps > 57 && ++p.good >= 3 && this.level > 0) {
      p.good = 0;
      this.applyLevel(this.level - 1);
    }
  }
  private onLost = (e: Event) => {
    e.preventDefault();
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.onContextLost?.();
  };
  setRunning(on: boolean) {
    this.running = on;
    if (on && !this.raf) this.loop();
  }
  private loop = () => {
    this.raf = 0;
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, this.clock.getDelta());
    this.adapt(performance.now());
    const t = this.clock.elapsedTime;
    U.uTime.value = t;
    this.post.final.uniforms.uTime.value = t;
    this.controls.update();
    this.applyMood(false, dt);
    if (this.captureAt.length && performance.now() >= this.captureAt[0]) {
      while (this.captureAt.length && performance.now() >= this.captureAt[0]) this.captureAt.shift();
      this.captureBackdrop();
    }
    if (this.arrivals.length) {
      for (const a of this.arrivals) {
        a.t = Math.min(1, a.t + dt / 0.9);
        // ease out with the smallest overshoot, like something set down and settling
        const k = a.t,
          c = 1.4;
        const e = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
        a.g.scale.setScalar(Math.max(0.001, a.s * e));
      }
      this.arrivals = this.arrivals.filter((a) => a.t < 1);
      this.shadowDirty = true;
    }
    this.renderShadow();
    const a = this.moodNow;
    // by day the lamps add nothing, so skip their loop in every pixel
    U.uLampCount.value = a.lampGain > 0.3 ? this.lampN : 0;
    // lamp brightness follows the time of day, and flames flicker
    for (let i = 0; i < U.uLampCount.value; i++) {
      const base = this.lampBase[i];
      if (!base) continue;
      const flick = 0.9 + 0.1 * Math.sin(t * 11 + i * 3.1) * Math.sin(t * 7.3 + i);
      (U.uLampCol.value[i] as THREE.Color).copy(base).multiplyScalar(a.lampGain * flick);
    }
    const wind = U.uWind.value;
    for (const b of this.allBuilt()) {
      b.update?.(t, wind);
      for (const f of b.flames) {
        const d = f.userData.flame;
        const s = 0.9 + 0.12 * Math.sin(t * 13 + f.id) + 0.06 * Math.sin(t * 29 + f.id * 2);
        d.core.scale.set(1, 2.1 * s, 1);
        d.core.position.x = Math.sin(t * 3 + f.id) * 0.002 * (1 + wind * 3);
        (d.halo.material as THREE.SpriteMaterial).opacity = (0.25 + 0.4 * Math.max(a.lampGain, 0.25)) * s;
      }
      b.group.traverse((o) => {
        if (o.userData.lampHalo) ((o as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.55 * a.lampGain;
      });
    }
    const glowGain = Math.max(0.08, a.lampGain);
    for (const b of this.fixed) b.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (m?.uniforms?.uGain) m.uniforms.uGain.value = glowGain;
    });
    this.butterflies.group.visible = a.day > 0.5;
    if (this.butterflies.group.visible) this.butterflies.update(t);
    const pxScale = this.renderer.domElement.height;
    this.fireflies.update(t, a.fireflies * (this.opts.season === "winter" ? 0 : 1), pxScale);
    this.weather.update(t, this.camera.position, this.opts.season === "winter" ? 0 : (this.opts.rain ?? 0), this.opts.season === "winter" ? 0.8 : 0);
    this.skyLanterns.update(t);
    this.presence.update(t);
    this.stringLights.update(t, 1 - a.day);

    // reflections of the garden in the wet path
    const reflOn = U.uWet.value > 0.3 && this.level < 3;
    this.groundMat.uniforms.uReflOn.value = reflOn ? 1 : 0;
    if (reflOn) {
      this.mirror.update(this.camera);
      // only what reads in a puddle: lamps, flames, stones, trunks and the sky; no leaves or grass
      const hide = [this.ground, this.grass, this.flowers, this.bedTufts, this.bedShrubs, this.bedFlorets, this.bedDaisies, this.oakLeaves, this.woodLeaves, this.pineLeaves, this.woodBark, this.woodBarkNear, this.backdrop.mesh, this.weather.lines, this.weather.flakes, this.fireflies.points];
      const was = hide.map((o) => o.visible);
      hide.forEach((o) => (o.visible = false));
      this.renderer.setRenderTarget(this.mirror.rt);
      this.renderer.clear();
      this.renderer.render(this.scene, this.mirror.cam);
      this.renderer.setRenderTarget(null);
      hide.forEach((o, i) => (o.visible = was[i]));
      this.groundMat.uniforms.uRefl.value = this.mirror.rt.texture;
      this.groundMat.uniforms.uTexMat.value.copy(this.mirror.texMat);
    }
    this.post.render(this.renderer, this.scene, this.camera);
  };

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.renderer.domElement.removeEventListener("pointermove", this.onMove);
    this.renderer.domElement.removeEventListener("click", this.onClick);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.onLost);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((x) => x.dispose());
    });
    this.post.dispose();
    this.shadowRT.dispose();
    this.shadowMat.dispose();
    this.mirror.rt.dispose();
    this.renderer.dispose();
  }
}
