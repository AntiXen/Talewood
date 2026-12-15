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

/** A neutral stand-in until a photographed material arrives: mid detail, flat normal, mid roughness. */
function flatDetail() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 140]), 1, 1);
  t.needsUpdate = true;
  return t;
}
/**
 * Photographed materials from Poly Haven (CC0), packed one per texture: R the surface's light and
 * dark detail around a mean of one half, G and B its normal, A its roughness. Colour stays ours.
 */
export const DETAIL_TEXTURES = ["rock", "bark", "wood", "flag"] as const;
function detailTexture(name: string) {
  const ph = { value: flatDetail() as THREE.Texture };
  if (typeof window !== "undefined")
    new THREE.TextureLoader().load(`/garden3d/tex/${name}.webp`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 4;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.needsUpdate = true;
      ph.value = t;
    });
  return ph;
}

/** A plain photographed map from public/garden3d/tex, filled in when it arrives. */
export function photoTexture(name: string, srgb = false) {
  const t = new THREE.Texture();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (typeof window !== "undefined") {
    const img = new Image();
    img.onload = () => {
      t.image = img;
      t.needsUpdate = true;
    };
    img.src = `/garden3d/tex/${name}.webp`;
  }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/** The photographed panorama (Poly Haven "lilienstein", CC0) behind the garden: sky, treeline and
 *  meadow in one image, cropped to the band a visitor can see. Smaller on small screens. */
function panoTexture() {
  const t = new THREE.Texture();
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  if (typeof window !== "undefined") {
    const img = new Image();
    img.onload = () => {
      t.image = img;
      t.needsUpdate = true;
      U.uPanoReady.value = 1;
    };
    img.src = `/garden3d/tex/${Math.max(window.innerWidth, window.innerHeight) * Math.min(2, window.devicePixelRatio || 1) > 1400 ? "pano" : "pano-lo"}.webp`;
  }
  return t;
}

export const U = {
  uNoise: { value: noiseTexture() },
  uPano: { value: null as unknown as THREE.Texture },
  uPanoReady: { value: 0 },
  uPanoMix: { value: 1 },
  uPanoRot: { value: -0.097 },
  uPanoGain: { value: new THREE.Vector3(1.3, 1.25, 1.15) },
  uTexRock: detailTexture("rock"),
  uTexBark: detailTexture("bark"),
  uTexWood: detailTexture("wood"),
  uTexFlag: detailTexture("flag"),
  // the oak's photographed bark colour (Poly Haven "jolcham_oak_bark_01", CC0): grey-brown with moss
  uBarkCol: { value: null as unknown as THREE.Texture },
  // the woods are split at a radius: x = 0 draw all, 1 only the near trees, 2 only the far ones
  uImp: { value: new THREE.Vector2(0, 19.5) },
  uTexSoil: detailTexture("soil"),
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
  // the sun's (or moon's) shadow map: every solid thing in the garden casts into it
  uShadowMap: { value: null as THREE.DepthTexture | null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowTexel: { value: 1 / 2048 },
  uShadowOn: { value: 0 },
};
// the photographed panorama is retired: the woods are drawn, so they share the garden's light
U.uPano.value = new THREE.Texture();
void panoTexture;
U.uBarkCol.value = photoTexture("oakbark-c", true);
export type Uniforms = typeof U;

export const NOISE_GLSL = /* glsl */ `
uniform sampler2D uNoise;
uniform sampler2D uPano;
uniform float uPanoMix, uPanoRot, uPanoReady;
uniform vec3 uPanoGain;
// the photographed panorama in direction d (the crop holds 63 degrees up to 21 down)
vec3 pano(vec3 d) {
  float u = atan(d.x, -d.z) / 6.28318 + .5 + uPanoRot;
  float v = .5 - asin(clamp(d.y, -1., 1.)) / 3.14159;
  v = clamp((v - .15) / .47, .002, .998);
  return texture2D(uPano, vec2(fract(u), 1. - v)).rgb * uPanoGain;
}
uniform sampler2D uTexRock, uTexBark, uTexWood, uTexFlag, uTexLawn, uTexSoil, uBarkCol;
// A photographed material laid on from all three sides: bends n by its normal map and returns its
// light/dark detail (around 1) and roughness.
vec2 triDetail(sampler2D t, vec3 p, inout vec3 n, float s, float k) {
  vec3 an = abs(n);
  an *= an;
  an *= an;
  an /= an.x + an.y + an.z;
  vec4 x = texture2D(t, p.zy * s), y = texture2D(t, p.xz * s), z = texture2D(t, p.xy * s);
  vec2 tx = x.gb * 2. - 1., ty = y.gb * 2. - 1., tz = z.gb * 2. - 1.;
  vec3 d = an.x * vec3(0., tx.y, tx.x) + an.y * vec3(ty.x, 0., ty.y) + an.z * vec3(tz.x, tz.y, 0.);
  n = normalize(n + d * k);
  vec4 m = x * an.x + y * an.y + z * an.z;
  return vec2(m.r * 2., m.a);
}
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
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowTexel, uShadowOn;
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
// Soft shadow from the key light: taps on a Poisson disc, each one a hardware-filtered 2x2
// comparison, so the edge is a smooth gradient rather than a stair.
const vec2 POISSON[8] = vec2[8](
  vec2(-.326, -.406), vec2(-.840, -.074), vec2(-.696, .457), vec2(-.203, .621), vec2(.962, -.195), vec2(.473, -.480),
  vec2(.519, .767), vec2(.185, -.893));
vec3 shadowCoord(vec3 p, vec3 n) {
  float slope = 1. - abs(dot(n, uSunDir));
  vec4 s = uShadowMat * vec4(p + n * (.02 + .05 * slope), 1.);
  return s.xyz / s.w - vec3(0., 0., .0006);
}
float shadowEdge(vec3 c, float sh) {
  vec2 edge = min(c.xy, 1. - c.xy);
  return mix(1., sh, smoothstep(0., .04, min(edge.x, edge.y)));
}
// for grass blades, which are small and many
float sunShadow4(vec3 p, vec3 n) {
  if (uShadowOn < .5) return 1.;
  vec3 c = shadowCoord(p, n);
  if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. || c.z > 1.) return 1.;
  // one hardware-filtered lookup: the blade is small, and its root shares the lawn's soft shade
  return shadowEdge(c, texture(uShadowMap, c));
}
float sunShadow(vec3 p, vec3 n) {
  if (uShadowOn < .5) return 1.;
  vec3 c = shadowCoord(p, n);
  if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. || c.z > 1.) return 1.;
  float sum = 0.;
  float rot = hash12(p.xz * 37.) * 6.2832;
  mat2 R = mat2(cos(rot), sin(rot), -sin(rot), cos(rot));
  for (int i = 0; i < 8; i++) sum += texture(uShadowMap, vec3(c.xy + R * POISSON[i] * uShadowTexel * 3.2, c.z));
  // fade toward the edge of the map so there is never a hard border
  return shadowEdge(c, sum / 8.);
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
  c = mix(c, uFogCol, f);
  // far off, everything dissolves into the photographed landscape in the same direction
  float k = uPanoMix * uPanoReady * smoothstep(20., 46., d);
  if (k > 0.) c = mix(c, pano((p - eye) / d), k);
  return c;
}
`;

const VERT = /* glsl */ `
${LIGHT_GLSL}
#if defined(LEAF) || defined(GRASS)
attribute vec2 aVisAo;
attribute vec4 aLeaf; // hue, size, flex, phase
#endif
uniform float uFlex;
#ifdef BARK
attribute vec4 aBark;
varying vec4 vBark;
#endif
#ifdef VLIT
uniform vec3 uColor, uEmissive;
uniform float uGloss, uTrans, uSnowCap;
varying vec3 vLit;
#endif
varying vec3 vWorld, vNormal, vColor;
varying vec2 vUv;
varying float vVis, vAo;
#ifdef IMPSPLIT
uniform vec2 uImp;
#endif
void main() {
  vec4 local = vec4(position, 1.);
  vec3 nrm = normal;
#ifdef USE_INSTANCING
  local = instanceMatrix * local;
  nrm = mat3(instanceMatrix) * nrm;
#endif
  vec4 wp = modelMatrix * local;
#ifdef IMPSPLIT
  {
    // the far woods are drawn into a backdrop now and then, the near trees every frame
  #ifdef USE_INSTANCING
    vec3 io = (modelMatrix * instanceMatrix * vec4(0, 0, 0, 1)).xyz;
  #else
    vec3 io = wp.xyz;
  #endif
    float far = step(uImp.y, length(io.xz - vec2(0., -4.)));
    if (uImp.x > .5 && abs(far - (uImp.x - 1.)) > .5) {
      gl_Position = vec4(0., 0., 2., 1.);
      return;
    }
  }
#endif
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
  vVis = aVisAo.x * sunShadow4(origin + vec3(0., .05, 0.), vec3(0., 1., 0.)); vAo = mix(.45, 1., position.y);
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
#ifdef BARK
  vBark = aBark;
#endif
#ifdef VLIT
  // grass and leaves are lit per vertex: they are small, and per pixel they would be lit many
  // times over where blades and sprays overlap
  vec3 nn = dot(n, cameraPosition - wp.xyz) < 0. ? -n : n;
  vec3 albedo = uColor * vColor;
#ifdef LEAF
  // snow lies on the upper face of sprays that are open to the sky, thickest along their top
  float lean = smoothstep(-.25, .5, nn.y);
  float open = smoothstep(.2, .75, vAo);
  float topSide = .55 + .45 * smoothstep(-.04, .08, wp.y - origin.y);
  float snow = uSnow * lean * open * topSide * (.6 + .4 * fract(aLeaf.w * 7.31));
  snow = smoothstep(.12, .55, snow);
  vec3 snowCol = vec3(.86, .9, .96);
#else
  float snow = uSnow * uSnowCap * smoothstep(.35, .8, nn.y);
  vec3 snowCol = vec3(.82, .86, .92);
#endif
  albedo = mix(albedo, snowCol, snow);
  float gloss = uGloss * (1. + uWet * 1.5) * (1. - snow);
  vLit = mist(shade(wp.xyz, nn, albedo, gloss, uTrans * (1. - snow * .8), vAo, vVis, cameraPosition) + uEmissive, wp.xyz, cameraPosition);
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
#ifdef BARK
varying vec4 vBark;
#endif
void main() {
  float alpha = 1.;
#ifdef ALPHA
  // a sharp but anti-aliased edge: with alpha-to-coverage the leaf outline is smoothed by MSAA
#ifdef ALPHA_A
  float a = texture2D(uAlpha, vUv).a;
#else
  float a = texture2D(uAlpha, vUv).r;
#endif
  alpha = clamp((a - .5) / max(fwidth(a), 1e-4) + .5, 0., 1.);
  if (alpha < .02) discard;
#endif
#ifdef VLIT
  vec3 lc = vLit;
#ifdef MAP
  lc *= texture2D(uMap, vUv).rgb;
#endif
  gl_FragColor = vec4(lc, alpha);
  return;
#endif
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 albedo = uColor * vColor;
#ifdef BARK
  {
    // oak bark: deep vertical furrows that wander, broken across into plates, as a height
    // field around and along each limb, turned into a per-pixel normal
    float th = atan(vBark.y, vBark.x);
    float r = max(vBark.w, .015);
    float N = 2. * max(3., floor(r * 3.14159 / .085));
    float w1 = vnoise(vec2(vBark.z * 1.7, th * 1.6 + 3.)) * 2.4 + vnoise(vec2(vBark.z * 6., th * 5.)) * .7;
    float ridge = abs(sin(th * N * .5 + w1));
    float plates = smoothstep(.25, .75, vnoise(vec2(vBark.z * 9. / max(r * 4., 1.), th * N * .5)));
    float hgt = pow(ridge, .5) * (.7 + .3 * plates);
    // photographed oak bark, wrapped round the limb a whole number of times so it never seams
    // the photographed bark laid on from three sides in world space: no seams where limbs meet
    vec3 ban = abs(n);
    ban *= ban;
    ban *= ban;
    ban /= ban.x + ban.y + ban.z;
    // two scales of the photo, mixed by a slow noise and offset per region, so no stripe of it
    // repeats down the trunk in step
    vec3 wp3 = vWorld + vec3(vnoise(vWorld.xz * .35) * 3.1, 0., vnoise(vWorld.zx * .35 + 7.) * 3.1);
    vec2 u1 = wp3.zy * vec2(1.3, .95), u2 = wp3.xz * 1.3, u3 = wp3.xy * vec2(1.3, .95);
    vec2 v1 = wp3.zy * vec2(.55, .4) + 13.7, v2 = wp3.xz * .55 + 13.7, v3 = wp3.xy * vec2(.55, .4) + 13.7;
    vec4 bt = texture2D(uTexBark, u1) * ban.x + texture2D(uTexBark, u2) * ban.y + texture2D(uTexBark, u3) * ban.z;
    hgt = mix(hgt, bt.r, .6);
    vec3 cA = texture2D(uBarkCol, u1).rgb * ban.x + texture2D(uBarkCol, u2).rgb * ban.y + texture2D(uBarkCol, u3).rgb * ban.z;
    vec3 cB = texture2D(uBarkCol, v1).rgb * ban.x + texture2D(uBarkCol, v2).rgb * ban.y + texture2D(uBarkCol, v3).rgb * ban.z;
    float mixAB = smoothstep(.3, .7, vnoise(vWorld.xz * .9 + vWorld.y * .6));
    vec3 barkCol = mix(cA, cB, mixAB);
    // the photo's pale lichen streaks are toned down to the odd patch, not a stripe
    float bl = dot(barkCol, vec3(.3, .59, .11));
    barkCol = mix(barkCol, barkCol * vec3(.78, .74, .68), smoothstep(.22, .45, bl) * (.6 + .4 * vnoise(vWorld.xy * 2.3)));
    // large, uneven variation: damp dark patches, drier grey ones, and moss on the upper sides
    // of limbs and the shaded side of the trunk
    float patchy = vnoise(vWorld.xz * .5 + vWorld.y * .35) * .6 + vnoise(vWorld.zy * 1.7) * .4;
    barkCol *= .72 + .55 * patchy;
    float mossy = smoothstep(.35, .85, n.y) * .7 + smoothstep(.2, -.6, dot(n.xz, normalize(uSunDir.xz))) * .35 * smoothstep(3.5, .4, vWorld.y);
    mossy *= smoothstep(.45, .7, vnoise(vWorld.xz * 1.3 + vWorld.y * .8));
    barkCol = mix(barkCol, vec3(.05, .085, .025) * (.8 + .5 * patchy), clamp(mossy, 0., .85));
    // fade the detail out where it would shimmer: far away or on thin twigs
    float fade = 1. - smoothstep(.25, .9, fwidth(th * N * .5));
    hgt = mix(.6, hgt, fade);
    float amp = .022 * clamp(r * 2.2, .25, 1.) * fade;
    vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
    float dhx = dFdx(hgt) * amp, dhy = dFdy(hgt) * amp;
    vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
    float det = dot(dpdx, r1);
    if (abs(det) > 1e-9) n = normalize(abs(det) * n - sign(det) * (dhx * r1 + dhy * r2));
    albedo *= .55 + .6 * hgt;
    // the photographed oak bark: its own greys, browns and moss, kept a little toward our tint
    albedo = mix(albedo, barkCol * 1.35 * (.75 + .4 * hgt), .8);
    // shade baked in at the foot, where the roots meet the soil and little sky reaches
    albedo *= mix(.5, 1., smoothstep(-.1, 1.3, vWorld.y));
  }
#endif
#ifdef MAP
  albedo *= texture2D(uMap, vUv).rgb;
#endif
  float glossK = 1.;
#ifdef SURF
  {
    // Nothing made by hand is perfectly smooth. Each kind of surface gets its own relief, from
    // triplanar noise in world space (wood follows its planks' UVs), as a per-pixel normal and a
    // little colour variation; the finest octaves fade out before they could shimmer.
    vec3 an = abs(n);
    an /= an.x + an.y + an.z;
    #define TRI(f) (vnoise(vWorld.yz * (f)) * an.x + vnoise(vWorld.xz * (f)) * an.y + vnoise(vWorld.xy * (f)) * an.z)
    float foot = length(fwidth(vWorld));
    float fine = 1. - smoothstep(.003, .012, foot);
    float hgt = 0., amp = 0.;
#if SURF == 1
    // stone: granite grain and speckle, pits, weathering and a touch of lichen
    float pit = smoothstep(.8, .92, TRI(52.));
    float sp = TRI(150.);
    hgt = .6 * TRI(20.) + .3 * TRI(64.) * fine - .2 * pit;
    amp = .0025;
    vec2 rk = triDetail(uTexRock, vWorld, n, 1.6, .7);
    albedo *= mix(1., rk.x, .6);
    albedo *= (.82 + .3 * TRI(3.2)) * mix(1., .8 + .36 * smoothstep(.5, .82, sp), fine) * (1. - .12 * pit);
    albedo = mix(albedo, albedo * vec3(.86, 1.06, .74), .45 * smoothstep(.62, .82, TRI(5.5)));
    glossK = .55 + .45 * (1. - pit);
    // moss and damp where the stone meets the soil, creeping up unevenly
    // stronger on the sides than on top, so a flat stone keeps its colour with a green rim
    float mossLine = .07 + .1 * TRI(6.);
    float moss = smoothstep(mossLine + .04, mossLine - .03, vWorld.y) * (.5 + .5 * smoothstep(.3, .65, TRI(22.))) * (.3 + .7 * (1. - smoothstep(.55, .95, n.y)));
    albedo = mix(albedo, vec3(.07, .12, .035) * (.8 + .4 * TRI(60.)), moss * .9);
    glossK *= 1. - .6 * moss;
#elif SURF == 2
    // wood: grain running along the plank, with the odd darker late-wood line
    float gr = vnoise(vec2(vUv.x * 1.8, vUv.y * 34.)) * .65 + vnoise(vec2(vUv.x * 5., vUv.y * 105.)) * .35;
    float late = smoothstep(.4, .6, fract(gr * 3.2));
    // the weathered planks' photographed grain on top: lengthwise along the plank
    vec4 wt = texture2D(uTexWood, vec2(vUv.x * .45, vUv.y * .45 + .37));
    hgt = .35 * gr + .65 * wt.r + .3 * vnoise(vec2(vUv.x * 26., vUv.y * 230.)) * fine;
    amp = .004;
    albedo *= (.8 + .3 * gr - .08 * late) * mix(1., wt.r * 2., .85);
    glossK *= 1.4 - wt.a;
    glossK = .7 + .3 * gr;
#elif SURF == 3
    // wax: soft and a little lumpy, with drips
    hgt = .7 * TRI(12.) + .3 * TRI(40.) * fine;
    amp = .003;
    albedo *= .94 + .1 * TRI(4.);
#elif SURF == 4
    // fabric, felt and rope: a fine nap
    hgt = .5 * TRI(90.) + .5 * TRI(260.) * fine;
    amp = .0016;
    albedo *= .86 + .22 * TRI(30.);
    glossK = .5;
#elif SURF == 5
    // metal: fine scratches, and rust where water sits
    float rust = smoothstep(.66, .86, TRI(8.));
    hgt = .4 * TRI(180.) * fine + .3 * TRI(26.);
    amp = .0012;
    albedo = mix(albedo, vec3(.08, .035, .012), rust * .55);
    glossK = 1. - .75 * rust;
#else
    // everything else: a slight hand-made unevenness
    hgt = .6 * TRI(26.) + .4 * TRI(85.) * fine;
    amp = .002;
    albedo *= .9 + .14 * TRI(6.);
#endif
    #undef TRI
    float fade = 1. - smoothstep(.02, .06, foot);
    vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
    float dhx = dFdx(hgt) * amp * fade, dhy = dFdy(hgt) * amp * fade;
    vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
    float det = dot(dpdx, r1);
    if (abs(det) > 1e-9) n = normalize(abs(det) * n - sign(det) * (dhx * r1 + dhy * r2));
  }
#endif
  // snow settles on whatever faces the sky
  float snow = uSnow * uSnowCap * smoothstep(.35, .8, n.y);
  albedo = mix(albedo, vec3(.82, .86, .92), snow);
  float gloss = uGloss * glossK * (1. + uWet * 1.5) * (1. - snow);
  float vis = vVis * sunShadow(vWorld, normalize(vNormal) * (gl_FrontFacing ? 1. : -1.));
  vec3 c = shade(vWorld, n, albedo, gloss, uTrans, vAo, vis, cameraPosition) + uEmissive;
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
  /** the cut-out is in the alpha map's alpha channel, not its red */
  alphaInA?: boolean;
  map?: THREE.Texture;
  grass?: boolean;
  side?: THREE.Side;
  snowCap?: number;
  bark?: boolean;
  /** what the surface is made of, for its relief and colour variation; "none" keeps it smooth */
  surface?: "rough" | "stone" | "wood" | "wax" | "fabric" | "metal" | "none";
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
  if (o.alphaInA) defines.ALPHA_A = "";
  if (o.grass) defines.GRASS = "";
  if (o.map) defines.MAP = "";
  if (o.leaf || o.grass) defines.VLIT = "";
  if (o.bark) defines.BARK = "";
  const SURFS = { rough: 0, stone: 1, wood: 2, wax: 3, fabric: 4, metal: 5 } as const;
  if (o.surface && o.surface !== "none") defines.SURF = String(SURFS[o.surface]);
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
