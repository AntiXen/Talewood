import * as THREE from "three";
import { NOISE_GLSL, U } from "./materials";

/** The sky dome: gradient, sun or moon disc with its glow, stars, drifting clouds lit from the
 *  sun's side, and a rainbow at its true 42 degrees from the point opposite the sun. */
export function skyMesh() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime,
      uWindDir: U.uWindDir,
      uSunDir: U.uSunDir,
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uDisc: { value: new THREE.Vector3(0, 1, 0) },
      uDiscSize: { value: 0.9997 },
      uStars: { value: 0 },
      uClouds: { value: 0.5 },
      uDay: { value: 1 },
      uRainbow: { value: 0 },
      uAmbSky: U.uSkyAmb,
      uNoise: U.uNoise,
      uPano: U.uPano,
      uPanoMix: U.uPanoMix,
      uPanoRot: U.uPanoRot,
      uPanoReady: U.uPanoReady,
      uPanoGain: U.uPanoGain,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uDiscSize, uStars, uClouds, uDay, uRainbow;
      uniform vec2 uWindDir;
      uniform vec3 uSunDir, uTop, uHorizon, uGlow, uDisc, uAmbSky;
      varying vec3 vDir;
      ${NOISE_GLSL}
      float fbm(vec2 p) { float t = 0., a = .5; for (int i = 0; i < 5; i++) { t += a * vnoise(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return t * 1.03; }
      vec3 spectrum(float t) { // red outside, violet inside
        return clamp(vec3(abs(t * 6. - 3.) - 1., 2. - abs(t * 6. - 2.), 2. - abs(t * 6. - 4.)), 0., 1.);
      }
      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, -.02);
        vec3 c = mix(uHorizon, uTop, pow(clamp(y * 1.5, 0., 1.), .5));
        float sm = max(0., dot(d, uDisc));
        c += uGlow * ((uDay > .5 ? .35 : .18) * pow(sm, uDay > .5 ? 60. : 18.) + .06 * pow(sm, 3.));
        float disc = smoothstep(uDiscSize, uDiscSize + .00008, sm);
        c += uGlow * disc * (uDay > .5 ? 6. : 9.);
        if (uStars > 0. && y > .03) {
          vec2 g = vec2(atan(d.x, d.z) * 260., y * 300.);
          vec2 cell = floor(g), f = fract(g) - .5;
          float h = hash12(cell);
          if (h > .985) {
            float tw = .6 + .4 * sin(uTime * (1. + h * 3.) + h * 40.);
            c += vec3(.8, .85, 1.) * uStars * .5 * hash12(cell + 7.) * tw * exp(-dot(f, f) * 40.) * smoothstep(.03, .2, y);
          }
        }
        if (y > .015 && uClouds > 0.) {
          float k = 1. / (y + .1);
          vec2 q = d.xz * k + uWindDir * uTime * .004;
          float dens = fbm(q * vec2(.5, .85) + 3.1);
          float cov = smoothstep(.62 - .18 * uClouds, .82 - .12 * uClouds, dens) * smoothstep(.015, .15, y);
          vec2 sd = normalize(uDisc.xz + 1e-4);
          float toward = fbm((q + sd * .12) * vec2(.5, .85) + 3.1);
          float lit = clamp(.55 + (dens - toward) * 5., 0., 1.);
          vec3 top = uDay > .5 ? vec3(1., .98, .94) * 1.15 : mix(uHorizon * 1.5, uGlow * .6, .3 + .7 * pow(sm, 3.));
          vec3 base = uDay > .5 ? vec3(.55, .62, .74) : uHorizon * .8 + uAmbSky * .2;
          vec3 cc = mix(base, top, lit) + uGlow * (.25 * pow(sm, 6.) * (1. - lit));
          c = mix(c, cc, cov * (uDay > .5 ? .92 : .75));
        }
        // by day the sky and horizon are the photographed panorama
        c = mix(c, pano(d), uPanoMix * uPanoReady);
        if (uRainbow > 0.) {
          // centred a little below the horizon opposite the sun, so the arch stands high over the
          // garden instead of hugging the treeline as a true 42 degree bow would at midday
          vec3 bc = normalize(vec3(-uSunDir.x, -.3, -uSunDir.z));
          float a = degrees(acos(clamp(dot(d, bc), -1., 1.)));
          float fade = uRainbow * smoothstep(0., .1, y);
          // the sky inside the bow is brighter, outside (Alexander's band) slightly darker
          c *= 1. + .12 * fade * smoothstep(41., 30., a) - .1 * fade * smoothstep(43., 45., a) * smoothstep(52., 49., a);
          float t = (a - 39.) / 3.6;
          if (t > 0. && t < 1.) {
            float soft = pow(sin(t * 3.14159), .7);
            vec3 sp = spectrum(1. - t);
            c = mix(c, c * .55 + sp * 1.1, soft * .75 * fade);
          }
          // the secondary bow, colours reversed
          float t2 = (a - 50.) / 4.;
          if (t2 > 0. && t2 < 1.) c = mix(c, c * .8 + spectrum(t2) * .6, sin(t2 * 3.14159) * .28 * fade);
        }
        gl_FragColor = vec4(c, 1.);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
