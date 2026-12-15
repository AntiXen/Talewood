import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// The frame after the scene is drawn: a cheap bloom and the colour grade of study #503.
// The bloom halves the image down five times and adds it back up with small tent filters
// (the "dual filter" approach), which looks like a wide glow for a fraction of the cost of
// three's UnrealBloomPass. The scene itself is drawn into a 4x multisampled buffer so edges,
// and leaf outlines through alpha-to-coverage, come out smooth.

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const SAFE = /* glsl */ `
vec3 safe(vec3 c) { if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return clamp(c, 0., 40.); }
`;

function mat(frag: string, uniforms: Record<string, THREE.IUniform>, additive = false) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NoBlending,
    transparent: additive,
  });
}

export class Post {
  sceneRT: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new FullScreenQuad();
  private pre: THREE.ShaderMaterial;
  private down: THREE.ShaderMaterial;
  private up: THREE.ShaderMaterial;
  final: THREE.ShaderMaterial;
  strength = 0.5;

  constructor(samples: number) {
    const opts = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.sceneRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples });
    for (let i = 0; i < 5; i++) {
      const rt = new THREE.WebGLRenderTarget(2, 2, opts);
      rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
      this.mips.push(rt);
    }
    this.pre = mat(
      /* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
      ${SAFE}
      vec3 bright(vec3 c) {
        float b = max(c.r, max(c.g, c.b));
        float soft = clamp(b - uThreshold + .5, 0., 1.);
        soft = soft * soft * .5;
        return c * max(soft, b - uThreshold) / max(b, 1e-4);
      }
      void main(){
        vec2 o = uTexel * .5;
        vec3 c = bright(safe(texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb)) + bright(safe(texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb))
               + bright(safe(texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb)) + bright(safe(texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb));
        gl_FragColor = vec4(c * .25, 1.);
      }`,
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0.9 } },
    );
    this.down = mat(
      /* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
      void main(){
        vec2 o = uTexel;
        vec3 c = texture2D(tSrc, vUv).rgb * 4.;
        c += texture2D(tSrc, vUv - o).rgb + texture2D(tSrc, vUv + o).rgb;
        c += texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv - vec2(o.x, -o.y)).rgb;
        gl_FragColor = vec4(c / 8., 1.);
      }`,
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
    );
    this.up = mat(
      /* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uWeight; varying vec2 vUv;
      void main(){
        vec2 o = uTexel;
        vec3 c = texture2D(tSrc, vUv + vec2(-o.x * 2., 0.)).rgb + texture2D(tSrc, vUv + vec2(o.x * 2., 0.)).rgb
               + texture2D(tSrc, vUv + vec2(0., -o.y * 2.)).rgb + texture2D(tSrc, vUv + vec2(0., o.y * 2.)).rgb;
        c += (texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb
            + texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb) * 2.;
        gl_FragColor = vec4(c / 12. * uWeight, 1.);
      }`,
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } },
      true,
    );
    this.final = mat(
      /* glsl */ `
      uniform sampler2D tScene, tBloom; uniform float uBloom, uExposure, uSat, uTime; uniform vec3 uShadow, uLight; varying vec2 vUv;
      ${SAFE}
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = safe(texture2D(tScene, vUv).rgb) + texture2D(tBloom, vUv).rgb * uBloom;
        vec2 q = vUv - .5;
        float vig = 1. - .95 * q.x * q.x - .75 * q.y * q.y;
        c *= vig * uExposure;
        float l = dot(c, vec3(.23, .69, .08));
        c *= mix(uShadow, uLight, smoothstep(.02, .6, l));
        c = max(vec3(l) + (c - vec3(l)) * uSat, 0.);
        // film-like greens: foliage that leans yellow is drawn toward a deeper, cooler green and
        // held back a little, so lawn and leaves stop glowing like plastic
        float green = clamp((c.g - max(c.r, c.b)) / (c.g + 1e-3) * 2.5, 0., 1.);
        c = mix(c, c * vec3(.84, .93, 1.02), green * .55);
        // shadows lean faintly teal, light faintly amber: the split of a printed photograph
        float sl = smoothstep(.0, .35, dot(c, vec3(.3, .59, .11)));
        c *= mix(vec3(.95, 1., 1.05), vec3(1.04, 1., .95), sl);
        vec3 z = max(c - .0025, 0.) * 1.32;
        // the print curve of study #503
        vec3 o = pow(clamp(z * (2.47 * z + .085) / (z * (2.39 * z + .761) + .201), 0., 1.), vec3(.493));
        // a gentle S in the mid-tones for depth
        o = mix(o, o * o * (3. - 2. * o), .22);
        float g = (h(gl_FragCoord.xy + uTime * 61.) + h(gl_FragCoord.yx * 1.3 + uTime * 17.) - 1.) * .008;
        gl_FragColor = vec4(o + .011 + g, 1.);
      }`,
      {
        tScene: { value: null },
        tBloom: { value: null },
        uBloom: { value: 0.5 },
        uExposure: { value: 1 },
        uShadow: { value: new THREE.Vector3(1, 1, 1) },
        uLight: { value: new THREE.Vector3(1, 1, 1) },
        uSat: { value: 1 },
        uTime: { value: 0 },
      },
    );
  }

  setSamples(n: number) {
    if (this.sceneRT.samples === n) return;
    this.sceneRT.dispose();
    this.sceneRT.samples = n;
  }

  /** Size in device pixels. */
  setSize(w: number, h: number) {
    this.sceneRT.setSize(w, h);
    let mw = w,
      mh = h;
    for (const rt of this.mips) {
      mw = Math.max(1, Math.round(mw / 2));
      mh = Math.max(1, Math.round(mh / 2));
      rt.setSize(mw, mh);
    }
  }

  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null, renderer: THREE.WebGLRenderer) {
    this.quad.material = m;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.sceneRT);
    renderer.clear();
    renderer.render(scene, camera);

    const m = this.mips;
    if (this.strength > 0.001) {
      this.pre.uniforms.tSrc.value = this.sceneRT.texture;
      this.pre.uniforms.uTexel.value.set(1 / this.sceneRT.width, 1 / this.sceneRT.height);
      this.pass(this.pre, m[0], renderer);
      for (let i = 1; i < m.length; i++) {
        this.down.uniforms.tSrc.value = m[i - 1].texture;
        this.down.uniforms.uTexel.value.set(1 / m[i - 1].width, 1 / m[i - 1].height);
        this.pass(this.down, m[i], renderer);
      }
      for (let i = m.length - 1; i > 0; i--) {
        this.up.uniforms.tSrc.value = m[i].texture;
        this.up.uniforms.uTexel.value.set(0.5 / m[i].width, 0.5 / m[i].height);
        this.up.uniforms.uWeight.value = 0.85;
        this.pass(this.up, m[i - 1], renderer);
      }
    }
    this.final.uniforms.tScene.value = this.sceneRT.texture;
    this.final.uniforms.tBloom.value = m[0].texture;
    this.final.uniforms.uBloom.value = this.strength;
    this.pass(this.final, null, renderer);
    renderer.autoClear = auto;
  }

  dispose() {
    this.sceneRT.dispose();
    this.mips.forEach((r) => r.dispose());
    this.quad.dispose();
    [this.pre, this.down, this.up, this.final].forEach((m) => m.dispose());
  }
}
