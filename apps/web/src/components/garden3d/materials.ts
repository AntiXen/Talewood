import * as THREE from "three";

// One light model for everything in the garden, written by hand in the manner of study #503:
// a key light (sun or moon) that the oak's leaf volume can block, a sky and ground fill,
// nearby lamps with soft falloff, a gloss lobe for wet things, translucency for leaves and
// petals, and exponential mist. Every material shares the same uniform objects, so changing
// the time of day is a handful of assignments.

export const MAX_LAMPS = 8;
export const MAX_CLEARS = 40;

/** Tileable random lattice; with linear filtering one lookup is one octave of value noise. */
function noiseTexture() {
  const N = 256;
  const d = new Uint8Array(N * N * 4);
  let seed = 1234567;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    d[i] = seed >> 23;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

export const U = {
  uNoise: { value: noiseTexture() },
  uTime: { value: 0 },
  uWind: { value: 0.5 },
  uWindDir: { value: new THREE.Vector2(1, 0.3).normalize() },
  uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
  uSunCol: { value: new THREE.Color(3, 2.8, 2.4) },
  uSkyAmb: { value: new THREE.Color(0.3, 0.4, 0.58) },
  uGroundAmb: { value: new THREE.Color(0.1, 0.11, 0.05) },
  uFogCol: { value: new THREE.Color(0.58, 0.68, 0.8) },
  uFogDens: { value: 0.004 },
  uWet: { value: 0.3 },
  uSnow: { value: 0 },
  uLampPos: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, -100, 0, 0.3)) },
  uLampCol: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color(0, 0, 0)) },
  uLampCount: { value: 0 },
  uCanopy: { value: null as THREE.Data3DTexture | null },
  uCanopyLo: { value: new THREE.Vector3() },
  uCanopySize: { value: new THREE.Vector3(1, 1, 1) },
  // the crown's shadow on the ground, baked per time of day: x0, z0, width, depth
  uShade: { value: null as THREE.Texture | null },
  uShadeRect: { value: new THREE.Vector4(-1, -1, 2, 2) },
};
export type Uniforms = typeof U;

export const NOISE_GLSL = /* glsl */ `
uniform sampler2D uNoise;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// one texture lookup: the lattice point plus a smoothstepped fraction, so it matches hashed value noise
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return texture2D(uNoise, (i + f + .5) / 256.).r;
}
`;

export const LIGHT_GLSL = /* glsl */ `
uniform float uTime, uWind, uFogDens, uWet, uSnow;
uniform vec2 uWindDir;
uniform vec3 uSunDir, uSunCol, uSkyAmb, uGroundAmb, uFogCol;
uniform vec4 uLampPos[${MAX_LAMPS}];
uniform vec3 uLampCol[${MAX_LAMPS}];
uniform int uLampCount;
uniform highp sampler3D uCanopy;
uniform vec3 uCanopyLo, uCanopySize;
uniform sampler2D uShade;
uniform vec4 uShadeRect;
${NOISE_GLSL}

float fbm2(vec2 p) { float t = 0., a = .5; for (int i = 0; i < 4; i++) { t += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return t * 1.07; }

// Gusts: a slow swell with quicker flurries riding on it.
float gust(float t) { return .55 + .3 * sin(t * .21) + .15 * sin(t * .53 + 1.3) + .1 * sin(t * 1.7 + .4); }
vec3 windOffset(vec3 wp, float flex, float phase) {
  float g = gust(uTime - dot(wp.xz, uWindDir) * .08) * uWind;
  float sway = sin(uTime * 1.3 + phase) * .35 + sin(uTime * 2.9 + phase * 1.7) * .15;
  vec2 d = uWindDir * (g * .6 + sway * g * .5);
  return vec3(d.x, -abs(sway) * g * .15, d.y) * flex;
}

// Below the crown the light path is the same as from the ground spot under it, so one lookup
// in the baked shade map replaces the march. Only points up in the crown march the volume.
float groundShade(vec3 p, vec3 dir) {
  vec2 g = p.xz - dir.xz * (p.y / max(dir.y, .05));
  vec2 uv = (g - uShadeRect.xy) / uShadeRect.zw;
  if (any(lessThan(uv, vec2(0))) || any(greaterThan(uv, vec2(1)))) return 1.;
  return texture2D(uShade, uv).r;
}
float canopyTrans(vec3 p, vec3 dir) {
  if (p.y < uCanopyLo.y - .2) return groundShade(p, dir);
  float tau = 0.;
  const int N = 18;
  float step = .55;
  for (int i = 0; i < N; i++) {
    vec3 q = p + dir * (step * (float(i) + .5));
    vec3 uvw = (q - uCanopyLo) / uCanopySize;
    if (uvw.y > 1. && dir.y > 0.) break;
    if (all(greaterThanEqual(uvw, vec3(0))) && all(lessThanEqual(uvw, vec3(1)))) tau += texture(uCanopy, uvw).r * 24. * step;
  }
  return exp(-.5 * tau);
}

vec3 shade(vec3 p, vec3 n, vec3 albedo, float gloss, float trans, float ao, float vis, vec3 eye) {
  float nd = dot(n, uSunDir);
  vec3 c = uSunCol * max(0., nd) * vis;
  c += uSunCol * (trans * max(0., -nd) * vis) * vec3(.85, 1.15, .45);
  c += mix(uGroundAmb, uSkyAmb, .5 + .5 * n.y) * ao;
  vec3 v = normalize(eye - p), m = reflect(-v, n);
  vec3 hil = vec3(0);
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    if (i >= uLampCount) break;
    vec3 u = uLampPos[i].xyz - p;
    float D = dot(u, u);
    float r = uLampPos[i].w;
    float s = 1. / (D + r * r);
    vec3 l = u * inversesqrt(D + 1e-4);
    c += uLampCol[i] * s * (max(0., dot(n, l)) + .06 + trans * .6);
    if (gloss > 0.) { float h = 1. - max(0., dot(m, l)); hil += uLampCol[i] * (gloss * .22 * s / ((1. + 60. * h) * (1. + 60. * h))); }
  }
  if (gloss > 0.) { float h = 1. - max(0., dot(m, uSunDir)); hil += uSunCol * (gloss * vis * .35 / ((1. + 90. * h) * (1. + 90. * h))); }
  return albedo * c + hil;
}

vec3 mist(vec3 c, vec3 p, vec3 eye) {
  float d = length(p - eye);
  float f = 1. - exp(-uFogDens * max(0., d - 4.));
  return mix(c, uFogCol, f);
}
`;

const VERT = /* glsl */ `
${LIGHT_GLSL}
#if defined(LEAF) || defined(GRASS)
attribute vec2 aVisAo;
attribute vec4 aLeaf; // hue, size, flex, phase
#endif
uniform float uFlex;
#ifdef VLIT
uniform vec3 uColor, uEmissive;
uniform float uGloss, uTrans, uSnowCap;
varying vec3 vLit;
#endif
varying vec3 vWorld, vNormal, vColor;
varying vec2 vUv;
varying float vVis, vAo;
void main() {
  vec4 local = vec4(position, 1.);
  vec3 nrm = normal;
#ifdef USE_INSTANCING
  local = instanceMatrix * local;
  nrm = mat3(instanceMatrix) * nrm;
#endif
  vec4 wp = modelMatrix * local;
  vec3 n = normalize(mat3(modelMatrix) * nrm);
  vColor = vec3(1);
#ifdef USE_COLOR
  vColor = color;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor *= instanceColor;
#endif
#if defined(LEAF)
  vec3 origin = (modelMatrix * instanceMatrix * vec4(0, 0, 0, 1)).xyz;
  wp.xyz += windOffset(origin, aLeaf.z, aLeaf.w);
  // leaves flutter about their own stalk as well
  wp.xyz += n * sin(uTime * 6. + aLeaf.w * 9.) * .02 * uWind * aLeaf.y;
  vVis = aVisAo.x; vAo = aVisAo.y;
#elif defined(GRASS)
  vec3 origin = (modelMatrix * instanceMatrix * vec4(0, 0, 0, 1)).xyz;
  // aVisAo.y is how much of the blade stands: low round the resting place and under gifts
  wp.y = origin.y + (wp.y - origin.y) * aVisAo.y;
  wp.xyz += windOffset(origin, position.y * position.y * aLeaf.z, aLeaf.w);
  vVis = aVisAo.x; vAo = mix(.45, 1., position.y);
#else
  float flex = uFlex * max(0., wp.y);
  if (uFlex > 0.) wp.xyz += windOffset(wp.xyz, flex * flex, wp.x * .7 + wp.z * .3);
  #ifdef CANOPY
  vVis = canopyTrans(wp.xyz + n * .05, uSunDir);
  #else
  vVis = 1.;
  #endif
  vAo = 1.;
#endif
  vWorld = wp.xyz;
  vNormal = n;
  vUv = uv;
#ifdef VLIT
  // grass and leaves are lit per vertex: they are small, and per pixel they would be lit many
  // times over where blades and sprays overlap
  vec3 nn = dot(n, cameraPosition - wp.xyz) < 0. ? -n : n;
  vec3 albedo = uColor * vColor;
  float snow = uSnow * uSnowCap * smoothstep(.35, .8, nn.y);
  albedo = mix(albedo, vec3(.82, .86, .92), snow);
  float gloss = uGloss * (1. + uWet * 1.5) * (1. - snow);
  vLit = mist(shade(wp.xyz, nn, albedo, gloss, uTrans, vAo, vVis, cameraPosition) + uEmissive, wp.xyz, cameraPosition);
#endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */ `
${LIGHT_GLSL}
uniform vec3 uColor, uEmissive;
uniform float uGloss, uTrans, uSnowCap;
uniform sampler2D uAlpha, uMap;
varying vec3 vWorld, vNormal, vColor;
varying vec2 vUv;
varying float vVis, vAo;
#ifdef VLIT
varying vec3 vLit;
#endif
void main() {
  float alpha = 1.;
#ifdef ALPHA
  // a sharp but anti-aliased edge: with alpha-to-coverage the leaf outline is smoothed by MSAA
  float a = texture2D(uAlpha, vUv).r;
  alpha = clamp((a - .5) / max(fwidth(a), 1e-4) + .5, 0., 1.);
  if (alpha < .02) discard;
#endif
#ifdef VLIT
  gl_FragColor = vec4(vLit, alpha);
  return;
#endif
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 albedo = uColor * vColor;
#ifdef MAP
  albedo *= texture2D(uMap, vUv).rgb;
#endif
  // snow settles on whatever faces the sky
  float snow = uSnow * uSnowCap * smoothstep(.35, .8, n.y);
  albedo = mix(albedo, vec3(.82, .86, .92), snow);
  float gloss = uGloss * (1. + uWet * 1.5) * (1. - snow);
  vec3 c = shade(vWorld, n, albedo, gloss, uTrans, vAo, vVis, cameraPosition) + uEmissive;
  gl_FragColor = vec4(mist(c, vWorld, cameraPosition), alpha);
}
`;

export type LitOpts = {
  color?: THREE.ColorRepresentation | [number, number, number];
  vertexColors?: boolean;
  gloss?: number;
  trans?: number;
  emissive?: [number, number, number];
  flex?: number;
  canopy?: boolean;
  leaf?: boolean;
  alphaMap?: THREE.Texture;
  map?: THREE.Texture;
  grass?: boolean;
  side?: THREE.Side;
  snowCap?: number;
};

const linColor = (c: LitOpts["color"]) => {
  if (Array.isArray(c)) return new THREE.Color(c[0], c[1], c[2]);
  const k = new THREE.Color(c ?? "#ffffff");
  return k; // THREE.Color converts sRGB hex to linear working space
};

/** The garden's lit material. Colours passed as arrays are already linear. */
export function lit(o: LitOpts = {}) {
  const defines: Record<string, string> = {};
  if (o.canopy) defines.CANOPY = "";
  if (o.leaf) defines.LEAF = "";
  if (o.alphaMap) defines.ALPHA = "";
  if (o.grass) defines.GRASS = "";
  if (o.map) defines.MAP = "";
  if (o.leaf || o.grass) defines.VLIT = "";
  const m = new THREE.ShaderMaterial({
    defines,
    uniforms: {
      ...U,
      uColor: { value: linColor(o.color) },
      uEmissive: { value: new THREE.Vector3(...(o.emissive ?? [0, 0, 0])) },
      uGloss: { value: o.gloss ?? 0 },
      uTrans: { value: o.trans ?? 0 },
      uFlex: { value: o.flex ?? 0 },
      uAlpha: { value: o.alphaMap ?? null },
      uMap: { value: o.map ?? null },
      uSnowCap: { value: o.snowCap ?? 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: o.side ?? (o.leaf || o.grass || o.alphaMap ? THREE.DoubleSide : THREE.FrontSide),
    vertexColors: !!o.vertexColors,
  });
  if (o.alphaMap) m.alphaToCoverage = true;
  return m;
}

/** Self-lit things: flames, lantern glass, fireflies. Values above 1 feed the bloom. */
export function glow(c: [number, number, number], additive = false) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Vector3(...c) }, uFogCol: U.uFogCol, uFogDens: U.uFogDens, uGain: { value: 1 } },
    vertexShader: `varying vec3 vW;
void main(){
 vec4 w = vec4(position, 1.);
#ifdef USE_INSTANCING
 w = instanceMatrix * w;
#endif
 w = modelMatrix * w; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uC, uFogCol; uniform float uFogDens, uGain; varying vec3 vW;
      void main(){ float d = length(vW - cameraPosition); float f = 1. - exp(-uFogDens * max(0., d - 4.)); gl_FragColor = vec4(mix(uC * uGain, uFogCol, f * .6), 1.); }`,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !additive,
    transparent: additive,
  });
}

/** A soft round glow sprite drawn additively, for halos the bloom alone would miss on phones. */
export function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.25, "rgba(255,255,255,.45)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}
