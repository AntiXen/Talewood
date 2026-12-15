import * as THREE from "three";
import { LIGHT_GLSL, MAX_LAMPS, U } from "./materials";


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
      uAoMap: { value: null },
      uAoRect: { value: new THREE.Vector4(0, 0, 1, 1) },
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
      uniform sampler2D uAoMap;
      uniform vec4 uAoRect;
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
        // small stone setts in running bond, each a little out of true, worn at the edges
        const float BW = .3, BH = .15;
        vec2 q = vec2(x - cx, z - pathStart);
        float row = floor(q.y / BH);
        float colf = q.x / BW + mod(row, 2.) * .5 + 20.;
        vec2 sid = vec2(floor(colf), row);
        // the path's edge follows the setts, not a ruled line: the outer ones are laid in or
        // left out at random, a few near the edge have gone, and the lawn has grown into the gaps
        float halfW = .72 + .05 * (vnoise(vec2(z * 1.7, 3.)) - .5);
        float bx = abs((sid.x + .5 - mod(row, 2.) * .5 - 20.) * BW);
        float sh = hash12(sid + 3.17);
        float laid = step(bx, halfW - .06 + .2 * (sh - .35)) * (1. - step(.86, hash12(sid + 9.1)) * step(halfW - .42, bx));
        float onPath = step(pathStart, z) * step(z, 16.) * laid;
        float rim = smoothstep(halfW - .45, halfW + .05, bx); // the outer setts: older, dirtier, sunk
        vec2 fr = vec2(fract(colf), fract(q.y / BH));
        fr += (vec2(vnoise(p.xz * 7. + sid), vnoise(p.xz * 7. + sid + 7.)) - .5) * .07;
        float edge = min(min(fr.x, 1. - fr.x) * BW, min(fr.y, 1. - fr.y) * BH);
        float chip = smoothstep(.55, .85, vnoise(p.xz * 13. + sid * 3.)) * .014;
        float joint = onPath * (1. - smoothstep(.005, .014 + chip, edge));
        float bevel = smoothstep(.003, .018 + chip, edge);
        float dish = bevel;
        float broad = fbm2(vec2(x * .9, z * .7));
        float grain = vnoise(vec2(x * 60., z * 50.));
        float puddle = onPath * clamp(smoothstep(.34, .5, broad + .05 * (grain - .5)) * .8 + .45 * dish, 0., 1.) * (1. - joint * .8);
        float lawnPuddle = (1. - onPath) * smoothstep(.62, .72, broad) * .4;
        float wet = uWet * (onPath > .5 ? .35 + .65 * puddle : .2 + lawnPuddle);
        float sr = hash12(sid);
        // a weathered mix of granite setts: warm grey, sandy, a few bluish
        vec3 sett = sr < .45 ? vec3(.15, .142, .132) : sr < .8 ? vec3(.19, .172, .145) : vec3(.125, .132, .142);
        float speck = vnoise(p.xz * 95.);
        float pit = smoothstep(.8, .93, vnoise(p.xz * 70. + sid * 5.));
        sett *= (.8 + .4 * vnoise(p.xz * 5. + sid)) * (.86 + .28 * speck) * (1. - .1 * pit) * (.72 + .28 * bevel);
        // the outer setts are dirtier, with moss creeping over them from the lawn
        float creep = rim * smoothstep(.4, .75, vnoise(p.xz * 6. + 4.));
        sett = mix(sett, sett * vec3(.8, .78, .7), rim * .6);
        sett = mix(sett, vec3(.06, .1, .03) * (.8 + .4 * speck), creep * .7);
        // the joints: dark soil, and moss where it is damp
        vec3 jointCol = mix(vec3(.04, .036, .028), vec3(.045, .085, .025), smoothstep(.35, .7, vnoise(p.xz * 18.)));
        vec3 stone = mix(sett, jointCol, joint);
        float lawnPatch = vnoise(vec2(x * .35 + 9., z * .35));
        vec3 lawn = mix(uLawn, uLawnDry, lawnPatch) * (.7 + .6 * vnoise(vec2(x * 2., z * 2.)));
        // fallen leaves in autumn
        float leafy = uFallen * smoothstep(.55, .6, vnoise(vec2(x * 9., z * 9.))) * smoothstep(.3, .7, vnoise(vec2(x * .5, z * .5)));
        lawn = mix(lawn, mix(vec3(.35, .12, .02), vec3(.45, .28, .03), vnoise(vec2(x * 17., z * 17.))), leafy);
        // where the lawn meets the path it is worn to bare earth in places
        float nearPath = step(pathStart - .2, z) * step(z, 16.) * (1. - onPath) * smoothstep(halfW + .22, halfW - .1, abs(x - cx));
        float worn = nearPath * smoothstep(.35, .7, vnoise(p.xz * 4.5 + 11.));
        lawn = mix(lawn, vec3(.075, .058, .04) * (.8 + .4 * vnoise(p.xz * 30.)), worn * .75);
        vec3 base = mix(lawn, stone, onPath);
        base *= 1. - .45 * wet;
        // snow lies on the lawn first, then on the stones
        float snow = uSnow * (onPath > .5 ? .7 : 1.) * smoothstep(.2, .5, vnoise(vec2(x * 1.3, z * 1.3)) + .3);
        base = mix(base, vec3(.8, .84, .9), snow);
        float vis = groundShade(p, uSunDir) * sunShadow(p, vec3(0., 1., 0.));
        // the soft dark under every gift, baked into a map whenever the gifts change
        vec2 aoUv = (p.xz - uAoRect.xy) / uAoRect.zw;
        float ao = all(greaterThan(aoUv, vec2(0.))) && all(lessThan(aoUv, vec2(1.))) ? texture2D(uAoMap, aoUv).r : 1.;
        vec3 n = vec3(0, 1, 0);
        // the setts' relief as a per-pixel normal: bevelled tops, a grainy, pitted face
        if (onPath > .5) {
          float hgt = bevel * (.88 + .12 * speck + .1 * vnoise(p.xz * 22. + sid)) - .12 * pit - .6 * joint;
          float fade = 1. - smoothstep(.02, .08, length(fwidth(p.xz)));
          vec3 dpdx = dFdx(p), dpdy = dFdy(p);
          float dhx = dFdx(hgt) * .014 * fade, dhy = dFdy(hgt) * .014 * fade;
          vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
          float det = dot(dpdx, r1);
          if (abs(det) > 1e-9) n = normalize(abs(det) * n - sign(det) * (dhx * r1 + dhy * r2));
        }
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
