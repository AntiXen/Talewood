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
      uBranch: { value: new THREE.Vector4(0, 2.4, -2.9, 2.6) },
      uRing: { value: new THREE.Vector3(0, -3.6, 4.4) },
      uLawn: { value: new THREE.Color(0.05, 0.085, 0.022) },
      uLawnDry: { value: new THREE.Color(0.1, 0.12, 0.03) },
      uFallen: { value: 0 },
      uAoMap: { value: null },
      uAoRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uGrass: { value: null as THREE.Texture | null },
      uGrassOn: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      uniform sampler2D uRefl;
      uniform mat4 uTexMat;
      uniform float uReflOn, uFallen, uGrassOn;
      uniform sampler2D uGrass;
      uniform vec3 uCp, uLawn, uLawnDry;
      uniform vec4 uBranch;
      uniform vec3 uRing;
      uniform sampler2D uAoMap;
      uniform vec4 uAoRect;
      varying vec3 vWorld;

      // the painting's path: straight out from the terrace, then bending left and opening out
      // toward the visitor (mirrors sbPathCentre / sbPathHalf in storybook.ts)
      float pathCenter(float z) {
        float rel = z - uCp.y;
        return uCp.x + .05 + .16 * smoothstep(2.2, 3.4, rel) - 2.1 * smoothstep(3.8, 7.2, rel);
      }
      float halfWidth(float z) {
        float rel = z - uCp.y;
        return .59 + .3 * smoothstep(4., 5.4, rel) + .1 * smoothstep(5.4, 9., rel) + .05 * (vnoise(vec2(z * 1.3, 3.)) - .5);
      }
      // signed distance to the edge of the paths (negative inside), main path and the side path
      float pathDist(vec2 xz) {
        float pathStart = uCp.y + 2.;
        float dMain = xz.y > pathStart && xz.y < 16. ? abs(xz.x - pathCenter(xz.y)) - halfWidth(xz.y) : 9.;
        dMain = max(dMain, pathStart - xz.y);
        vec2 a = uBranch.xy, b = uBranch.zw;
        vec2 pa = xz - a, ba = b - a;
        float t = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
        float dSide = length(pa - ba * t) - mix(.46, .4, t) - .05 * (vnoise(xz * 1.6) - .5);
        return min(dMain, dSide);
      }

      void main() {
        vec3 p = vWorld;
        float x = p.x, z = p.z;
        float cx = pathCenter(z);
        float pathStart = uCp.y + 2.;
        float halfW = halfWidth(z);
        // irregular flagstones: a jittered cell pattern, each cell one stone. Worked out only
        // near the paths; everywhere else this pixel is lawn.
        float here = pathDist(p.xz);
        // big irregular flags, as in the painting: most half a metre to seventy centimetres across
        const float CELL = .6;
        vec2 gg = p.xz / CELL;
        vec2 ip = floor(gg), fp = fract(gg);
        float d1 = 8., d2 = 8.;
        vec2 sid = vec2(0), sc = vec2(.5);
        if (here < .35) for (int j = -1; j <= 1; j++)
          for (int i = -1; i <= 1; i++) {
            vec2 o = vec2(float(i), float(j));
            vec2 c = o + .14 + .72 * vec2(hash12(ip + o), hash12(ip + o + 17.3));
            float d = length(c - fp);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              sid = ip + o;
              sc = c;
            } else if (d < d2) d2 = d;
          }
        vec2 stoneCentre = (ip + sc) * CELL;
        float edge = (d2 - d1) * CELL * .5;
        // a stone is laid where its middle falls well inside the path; along the edge some are
        // left out and the lawn has grown into their place, so the outline is never ruled
        float cd = pathDist(stoneCentre);
        float laid = step(cd, -.04 + .16 * (hash12(sid + 3.17) - .4));
        float onPath = here < .35 ? laid * step(here, .12) : 0.;
        float rim = smoothstep(-.4, 0., cd); // the outer stones: older, dirtier, sunk
        float chip = smoothstep(.55, .85, vnoise(p.xz * 11. + sid * 3.)) * .018;
        float joint = onPath * (1. - smoothstep(.02, .042 + chip, edge));
        float bevel = smoothstep(.006, .03 + chip, edge);
        float dish = bevel;
        vec2 fr = vec2(0);
        float bx = 0.;
        float broad = fbm2(vec2(x * .9, z * .7));
        float grain = vnoise(vec2(x * 60., z * 50.));
        float puddle = onPath * clamp(smoothstep(.34, .5, broad + .05 * (grain - .5)) * .8 + .45 * dish, 0., 1.) * (1. - joint * .8);
        float lawnPuddle = (1. - onPath) * smoothstep(.62, .72, broad) * .4;
        float wet = uWet * (onPath > .5 ? .35 + .65 * puddle : .2 + lawnPuddle);
        float sr = hash12(sid);
        // pale weathered limestone and sandstone flags: cream, warm grey, a few cooler
        // warm sandstone flags, as in the painting: buff, honey and a few greyer
        vec3 sett = (sr < .3 ? vec3(.36, .24, .14) : sr < .55 ? vec3(.4, .27, .17) : sr < .75 ? vec3(.38, .27, .2) : sr < .9 ? vec3(.31, .26, .2) : vec3(.42, .3, .17)) * .72;
        // each flag is darker toward its worn edges and paler where feet have polished its middle
        sett *= .78 + .3 * smoothstep(.0, .14, edge);
        float speck = vnoise(p.xz * 95.);
        // each flag gets its own patch of a photographed stone face
        vec4 fl = texture2D(uTexFlag, p.xz * .8 + sid * .379);
        float pit = smoothstep(.8, .93, vnoise(p.xz * 70. + sid * 5.));
        sett *= (.85 + .3 * vnoise(p.xz * 5. + sid)) * mix(1., fl.r * 2., .9) * (1. - .08 * pit) * (.72 + .28 * bevel);
        // the outer setts are dirtier, with moss creeping over them from the lawn
        float creep = rim * smoothstep(.4, .75, vnoise(p.xz * 6. + 4.));
        sett = mix(sett, sett * vec3(.8, .78, .7), rim * .6);
        sett = mix(sett, vec3(.06, .1, .03) * (.8 + .4 * speck), creep * .7);
        // the joints: grass and moss grown between the flags, soil showing here and there
        vec3 jointCol = mix(vec3(.06, .05, .03), vec3(.1, .17, .035), smoothstep(.15, .5, vnoise(p.xz * 14.)));
        vec3 stone = mix(sett, jointCol, joint);
        float lawnPatch = vnoise(vec2(x * .35 + 9., z * .35));
        // a carpet of moss over the whole garden: soft cushions, each a little lighter on top, a
        // fine velvety speckle, and here and there a little brown earth showing between them
        float cush = vnoise(p.xz * 7.) * .6 + vnoise(p.xz * 17. + 3.) * .4;
        float velvet = vnoise(p.xz * 61.) * .6 + vnoise(p.xz * 140.) * .4;
        float tone = smoothstep(.25, .8, lawnPatch * .55 + cush * .45);
        vec3 lawn = mix(uLawn, uLawnDry, tone) * (.68 + .5 * cush) * (.82 + .34 * velvet);
        // darker in the creases between cushions, and a touch less saturated than fresh grass
        lawn *= mix(.6, 1., smoothstep(.12, .42, cush));
        
        // the grass itself: a picture of a real lawn seen from above (rendered from the 3D grass
        // model Amit sent), laid over the carpet in two sizes so its two-metre tile never shows
        if (uGrassOn > .5) {
          vec2 g1 = p.xz * .5, g2 = mat2(.8, -.6, .6, .8) * p.xz * .19 + .37;
          vec3 gr = mix(texture2D(uGrass, g1).rgb, texture2D(uGrass, g2).rgb, .35);
          vec3 detail = clamp(gr / vec3(.075, .12, .032), vec3(.25), vec3(2.2));
          lawn *= mix(vec3(1.), detail, .85);
        }
        // a few olive and golden cushions among the green
        lawn = mix(lawn, lawn * vec3(1.15, 1.05, .6), .5 * smoothstep(.62, .78, vnoise(p.xz * 2.3 + 7.)));
        float earth = smoothstep(.8, .86, vnoise(p.xz * 1.1 + 5.)) * smoothstep(.45, .25, cush);
        float mossH = cush * .8 + velvet * .2 - earth * .6;
        // dark soil and mulch inside the ring of boulders round the resting place
        vec4 st = texture2D(uTexSoil, p.xz * .6);
        // inside the ring wall round the oak: dark soil between the plants
        float bed = smoothstep(uRing.z - .1, uRing.z - .45, length(p.xz - uRing.xy) + .08 * (vnoise(p.xz * 3.) - .5));
        // fallen leaves in autumn
        float leafy = uFallen * smoothstep(.55, .6, vnoise(vec2(x * 9., z * 9.))) * smoothstep(.3, .7, vnoise(vec2(x * .5, z * .5)));
        lawn = mix(lawn, mix(vec3(.35, .12, .02), vec3(.45, .28, .03), vnoise(vec2(x * 17., z * 17.))), leafy);
        // where the lawn meets the path it is worn to bare earth in places
        float nearPath = (1. - onPath) * smoothstep(.22, -.05, here);
        float worn = nearPath * smoothstep(.35, .7, vnoise(p.xz * 4.5 + 11.));
        vec3 soil = vec3(.075, .052, .034) * mix(1., st.r * 2., .9);
        lawn = mix(lawn, soil, max(max(worn * .5, bed * .92), earth * .55));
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
          float hgt = bevel * (.8 + .35 * fl.r) - .1 * pit - .6 * joint;
          float fade = 1. - smoothstep(.02, .08, length(fwidth(p.xz)));
          vec3 dpdx = dFdx(p), dpdy = dFdy(p);
          float dhx = dFdx(hgt) * .014 * fade, dhy = dFdy(hgt) * .014 * fade;
          vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
          float det = dot(dpdx, r1);
          if (abs(det) > 1e-9) n = normalize(abs(det) * n - sign(det) * (dhx * r1 + dhy * r2));
        } else {
          // the moss cushions' gentle relief
          float fade = 1. - smoothstep(.03, .12, length(fwidth(p.xz)));
          vec3 dpdx = dFdx(p), dpdy = dFdy(p);
          float dhx = dFdx(mossH) * .02 * fade, dhy = dFdy(mossH) * .02 * fade;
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
