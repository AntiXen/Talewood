import * as THREE from "three";
import { LIGHT_GLSL, MAX_LAMPS, U } from "./materials";

export const MAX_BLOBS = 48;

/** The lawn, the flagstone path and the puddles on it. Lit per pixel with the shared light model.
 *  Wet flags reflect the garden through a mirrored camera, and every lamp pulls a long, broken
 *  column of light toward the viewer, the signature of study #503. */
export function groundMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uRefl: { value: null as THREE.Texture | null },
      uTexMat: { value: new THREE.Matrix4() },
      uReflOn: { value: 1 },
      uCp: { value: new THREE.Vector3(0, 0.1, 0) },
      uLawn: { value: new THREE.Color(0.05, 0.085, 0.022) },
      uLawnDry: { value: new THREE.Color(0.1, 0.12, 0.03) },
      uFallen: { value: 0 },
      uBlobs: { value: Array.from({ length: MAX_BLOBS }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uBlobCount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      uniform sampler2D uRefl;
      uniform mat4 uTexMat;
      uniform float uReflOn, uFallen;
      uniform vec3 uCp, uLawn, uLawnDry;
      uniform vec4 uBlobs[${MAX_BLOBS}];
      uniform int uBlobCount;
      varying vec3 vWorld;

      float pathCenter(float z) {
        float wander = .25 * sin(z * .35);
        return mix(wander, uCp.x, smoothstep(uCp.y + 5., uCp.y + .6, z));
      }

      void main() {
        vec3 p = vWorld;
        float x = p.x, z = p.z;
        float cx = pathCenter(z);
        float pathStart = uCp.y + .55;
        float onPath = step(pathStart, z) * step(z, 16.) * (1. - smoothstep(.72, .8, abs(x - cx)));
        // flagstones in staggered rows, slightly dished so water stands in the middle
        float px = (x - cx) / .78, pz = (z - pathStart) / .62;
        float row = floor(pz);
        float cell = fract(px * .9 + mod(row, 2.) * .5 + 10.), crow = fract(pz);
        float edge = min(min(cell, 1. - cell), min(crow, 1. - crow));
        float joint = onPath * (1. - smoothstep(0., .065, edge));
        float dish = smoothstep(0., .25, edge);
        float broad = fbm2(vec2(x * .9, z * .7));
        float grain = vnoise(vec2(x * 60., z * 50.));
        float puddle = onPath * clamp(smoothstep(.34, .5, broad + .05 * (grain - .5)) * .8 + .45 * dish, 0., 1.) * (1. - joint * .8);
        float lawnPuddle = (1. - onPath) * smoothstep(.62, .72, broad) * .4;
        float wet = uWet * (onPath > .5 ? .35 + .65 * puddle : .2 + lawnPuddle);
        float flagId = hash12(vec2(floor(px * .9 + mod(row, 2.) * .5 + 10.), row));
        vec3 stone = vec3(.14, .135, .13) * (.75 + .5 * vnoise(vec2(x * 3., z * 3.))) * (.85 + .3 * flagId) * (1. - joint * .55);
        float lawnPatch = vnoise(vec2(x * .35 + 9., z * .35));
        vec3 lawn = mix(uLawn, uLawnDry, lawnPatch) * (.7 + .6 * vnoise(vec2(x * 2., z * 2.)));
        // fallen leaves in autumn
        float leafy = uFallen * smoothstep(.55, .6, vnoise(vec2(x * 9., z * 9.))) * smoothstep(.3, .7, vnoise(vec2(x * .5, z * .5)));
        lawn = mix(lawn, mix(vec3(.35, .12, .02), vec3(.45, .28, .03), vnoise(vec2(x * 17., z * 17.))), leafy);
        vec3 base = mix(lawn, stone, onPath);
        base *= 1. - .45 * wet;
        // snow lies on the lawn first, then on the stones
        float snow = uSnow * (onPath > .5 ? .7 : 1.) * smoothstep(.2, .5, vnoise(vec2(x * 1.3, z * 1.3)) + .3);
        base = mix(base, vec3(.8, .84, .9), snow);
        float vis = groundShade(p, uSunDir) * sunShadow(p, vec3(0., 1., 0.));
        float ao = 1.;
        for (int i = 0; i < ${MAX_BLOBS}; i++) {
          if (i >= uBlobCount) break;
          vec4 b = uBlobs[i];
          float d = length(p.xz - b.xy) / b.z;
          ao *= 1. - b.w * exp(-d * d * 2.);
        }
        vec3 n = vec3(0, 1, 0);
        // rain rings on the puddles
        vec2 rip = vec2(0);
        if (uWet > .6) {
          for (int k = 0; k < 2; k++) {
            float sc = k == 0 ? 2.1 : 3.3;
            vec2 f = p.xz * sc + float(k) * vec2(2.37, .74);
            vec2 c = floor(f);
            vec2 uv = fract(f) - .5 + .3 * (vec2(hash12(c + 118.), hash12(c + 162.)) - .5);
            float ph = fract(.9 * uTime + hash12(c - 712.));
            float l = length(uv) + 1e-4, q = l - .47 * ph;
            float wave = (1. - smoothstep(.13, .82, ph)) * smoothstep(0., .04, ph) * exp(-pow((q + .021) * 16., 2.)) * sin(q * 97.);
            rip += uv / l * wave * .012 * step(ph, .82);
          }
        }
        vec3 c = shade(p, n, base, 0., 0., ao, vis * ao, cameraPosition);
        vec3 eye = cameraPosition;
        // mirror reflection, blurred more where the stone is rough
        if (uReflOn > .5 && wet > .02) {
          vec4 rc = uTexMat * vec4(p, 1.);
          vec2 uv = rc.xy / rc.w + rip * 1.6;
          float rough = onPath > .5 ? .003 + .03 * (1. - puddle) : .05;
          vec3 r = texture2D(uRefl, uv).rgb * .45;
          for (int i = 0; i < 5; i++) r += texture2D(uRefl, uv + vec2(i % 2 == 0 ? -rough * .25 : rough * .25, (float(i) - 2.) * rough * .6)).rgb * .11;
          vec3 v = normalize(eye - p);
          float fres = (.02 + .98 * pow(1. - max(0., v.y), 5.)) * (.15 + .85 * max(puddle, lawnPuddle));
          c += r * fres * wet * 1.6;
        }
        // each lamp lays a long, broken column of light on the wet stone
        if (wet > .05) {
          vec3 v = normalize(p - eye);
          vec3 R = reflect(v, n);
          vec3 side = normalize(cross(R, vec3(0, 1, 0)));
          for (int i = 0; i < ${MAX_LAMPS}; i++) {
            if (i >= uLampCount) break;
            vec3 L = uLampPos[i].xyz;
            vec3 toL = L - p;
            float t = dot(toL, R);
            if (t <= 0.) continue;
            vec3 err = toL - R * t;
            float lat = dot(err, side) + (rip.x + rip.y) * t * 1.5;
            float vert = dot(err, cross(side, R));
            float width = .05 + .012 * t;
            float along = exp(-abs(vert) / (.12 + .06 * t + 2.5 * (1. - puddle) * t * .05));
            float breakup = .35 + .65 * smoothstep(.25, .7, vnoise(vec2(x * 6. + L.x, z * 26.)));
            float core = exp(-pow(lat / width, 2.)) * along * breakup;
            float halo = exp(-pow(lat / (width * 4.), 2.)) * along * .15;
            c += uLampCol[i] * (core + halo) * wet * (.6 + .4 * puddle) * 3.5 / (1. + .15 * t);
          }
        }
        gl_FragColor = vec4(mist(c, p, eye), 1.);
      }
    `,
  });
}

/** A mirrored camera below the ground, rendering what the wet stone sees. Ported from three's
 *  Reflector, kept apart so the ground can mix the reflection into its own lighting. */
export class Mirror {
  rt: THREE.WebGLRenderTarget;
  cam = new THREE.PerspectiveCamera();
  texMat = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private target = new THREE.Vector3();
  private lookAt = new THREE.Vector3(0, 0, -1);
  private rot = new THREE.Matrix4();
  constructor(w: number, h: number) {
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
  }
  setSize(w: number, h: number) {
    this.rt.setSize(w, h);
  }
  update(camera: THREE.PerspectiveCamera) {
    const n = new THREE.Vector3(0, 1, 0);
    const view = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    view.reflect(n).negate();
    view.y = -camera.position.y;
    view.x = camera.position.x;
    view.z = camera.position.z;
    this.rot.extractRotation(camera.matrixWorld);
    this.lookAt.set(0, 0, -1).applyMatrix4(this.rot).add(camera.position);
    this.target.set(this.lookAt.x, -this.lookAt.y, this.lookAt.z);
    this.cam.position.copy(view);
    this.v.set(0, 1, 0).applyMatrix4(this.rot);
    this.cam.up.set(this.v.x, -this.v.y, this.v.z);
    this.cam.lookAt(this.target);
    this.cam.far = camera.far;
    this.cam.near = camera.near;
    this.cam.fov = camera.fov;
    this.cam.aspect = camera.aspect;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.texMat.multiply(this.cam.projectionMatrix).multiply(this.cam.matrixWorldInverse);
  }
}
