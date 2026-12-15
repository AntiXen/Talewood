import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit, type LitOpts } from "./materials";

/**
 * Photo-scanned and hand-modelled plants and stones from Poly Haven (CC0), reduced for the web and
 * kept in public/garden3d/models. Each model comes back as one geometry per texture, in metres, with
 * its colour map; the garden draws them with its own lighting so they sit in the same light.
 */
export type ModelPart = { geo: THREE.BufferGeometry; map: THREE.Texture | null; cutout: boolean; name: string };

const loader = new GLTFLoader();
const cache = new Map<string, Promise<ModelPart[][]>>();

/** Load a model; one entry per node of the file (a set of rocks gives one entry per rock). */
export function loadModel(name: string, perNode = false): Promise<ModelPart[][]> {
  const key = name + perNode;
  let p = cache.get(key);
  if (!p) {
    p = loader.loadAsync(`/garden3d/models/${name}.glb`).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const groups: THREE.Mesh[][] = [];
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        if (perNode || !groups.length) groups.push([]);
        groups[groups.length - 1].push(m);
      });
      return groups.map((meshes) => {
        const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
        for (const m of meshes) {
          const g = m.geometry.clone();
          g.applyMatrix4(m.matrixWorld);
          for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
          const mat = m.material as THREE.Material;
          byMat.set(mat, [...(byMat.get(mat) ?? []), g]);
        }
        return [...byMat].map(([mat, gs]) => {
          const std = mat as THREE.MeshStandardMaterial;
          const map = std.map ?? null;
          if (map) {
            map.wrapS = map.wrapT = THREE.RepeatWrapping;
            map.anisotropy = 4;
            map.needsUpdate = true;
          }
          return { geo: gs.length > 1 ? mergeGeometries(gs) : gs[0], map, cutout: std.transparent || std.alphaTest > 0 || std.name.includes("leaves") || ["sorrel", "celandine", "moss"].includes(name), name: std.name };
        });
      });
    });
    cache.set(key, p);
  }
  return p;
}

/** The garden's own material for a model part: lit like everything else, cut out by its alpha. */
export function partMaterial(part: ModelPart, extra: Partial<LitOpts> = {}) {
  return lit({
    map: part.map ?? undefined,
    ...(part.cutout && part.map ? { alphaMap: part.map, alphaInA: true, side: THREE.DoubleSide, trans: 0.45 } : {}),
    surface: "none",
    gloss: 0.08,
    ...extra,
  });
}

/** Size of a geometry's bounds. */
export function sizeOf(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!.getSize(new THREE.Vector3());
}
