// The garden of the reference painting (frame 1), measured off the picture.
//
// The frame was calibrated as a camera: eye 1.72 m above the lawn, looking level, vertical field
// of view 46 degrees (the garden's own camera), horizon on row 385 of 1344 x 756. Every object's
// foot was then read off the picture and carried back onto the lawn (or onto the raised bed or
// the stone terrace, where it stands on those), and its height and width read at that distance.
// The numbers below are those measurements, in metres, relative to the headstone (cp): +x to the
// visitor's right, +z toward the visitor. See /lab notes for the full table.

export const SB = {
  /** the oak's foot is this far behind the headstone */
  trunkBack: 0.99,
  /** the soil inside the ring wall, raised to nearly the wall's top */
  bedY: 0.62,
  /** the traced oak was drawn at 8.6 m to the frame top; the painting's oak is 5.5 m */
  oakScale: 0.6393,
  /** the visitor's first view */
  eye: 1.72,
  camBack: 9.31,
  /** the ring wall: an oval centred on the oak, open at the front where the terrace comes in */
  ring: { rx: 3.1, rz: 2.05 },
  wallH: 0.68,
  /** the wall turns in toward the stone where it meets the terrace */
  nicheX: 1.3,
  /** the round stone terrace in front of the stone: a half oval out front plus the niche */
  terrace: { cz: 1.2, rx: 1.38, rz: 0.9, h: 0.1 },
  lanterns: [
    [-1.04, 1.51],
    [-0.7, 0.72],
    [0.68, 0.72],
    [1.1, 1.51],
  ] as [number, number][],
  candles: [
    [-0.43, 0.67, 1],
    [-0.25, 0.92, 0],
    [0.23, 0.82, 0],
    [0.44, 0.62, 1],
  ] as [number, number, number][],
  bench: { x: -4.08, z: 0.55, len: 1.37 },
  arch: { x: -4.68, z: -0.26, w: 1.45, h: 2.36, d: 0.5 },
  /** the bench and arch face the stone, turned a little toward the visitor */
  faceRot: 0.52,
  birdbath: { x: 3.14, z: 3.53 },
  fence: { back: -5.28, half: 15, front: 9, postH: 0.98, rails: [0.36, 0.7], step: 2 },
  blossoms: [
    { x: -15.65, z: -12.57, h: 7.5, kind: "white" },
    { x: 12.83, z: -8.71, h: 6.4, kind: "pink" },
  ],
};

/** The front of the ring wall at x (relative to the oak), as a distance in front of the oak. */
export const ringFront = (x: number) => SB.ring.rz * Math.sqrt(Math.max(0, 1 - (x / SB.ring.rx) ** 2));

/** The niche: from the ring's front at nicheX in to the side of the headstone (relative to cp). */
export function nicheCurve(side: number, n = 10): [number, number][] {
  const z0 = ringFront(SB.nicheX) - SB.trunkBack;
  const a: [number, number] = [side * SB.nicheX, z0],
    c: [number, number] = [side * 1.12, 0.12],
    b: [number, number] = [side * 0.42, -0.2];
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/** The terrace's outline relative to cp, counter-clockwise seen from above. */
export function terraceOutline(): [number, number][] {
  const T = SB.terrace;
  const pts: [number, number][] = [];
  // the front half oval, right to left
  for (let i = 0; i <= 24; i++) {
    const u = (i / 24) * Math.PI;
    pts.push([Math.cos(u) * T.rx, T.cz + Math.sin(u) * T.rz]);
  }
  // in along the left side of the niche to the stone, across, and out along the right
  const left = nicheCurve(-1);
  const right = nicheCurve(1).reverse();
  pts.push(...left, ...right);
  return pts;
}

/** Whether (x, z), relative to cp, is on the terrace. */
export function onTerrace(x: number, z: number) {
  const poly = terraceOutline();
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i],
      [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The path: straight out from the terrace, then bending left and opening toward the visitor. */
export const sbPathCentre = (rel: number) => 0.05 + 0.16 * smoothstep(2.2, 3.4, rel) - 2.1 * smoothstep(3.8, 7.2, rel);
export const sbPathHalf = (rel: number) => 0.59 + 0.3 * smoothstep(4.0, 5.4, rel) + 0.1 * smoothstep(5.4, 9, rel);
export const SB_PATH_START = 2.0;

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** The wall's line relative to the oak: round the back from one side of the opening to the other. */
export function ringWallLine(step = 0.05): [number, number][] {
  const { rx, rz } = SB.ring;
  // angle measured from +x, counter-clockwise seen from above with +z toward the visitor
  const pts: [number, number][] = [];
  const n = Math.ceil((2 * Math.PI * Math.max(rx, rz)) / step);
  // sweep the angle from the opening's right edge clockwise (through the back) to its left
  const a0 = Math.atan2(ringFront(SB.nicheX) / rz, SB.nicheX / rx); // right edge, front
  const a1 = Math.PI - a0; // left edge, front
  const span = 2 * Math.PI - (a1 - a0);
  for (let i = 0; i <= n; i++) {
    const a = a0 - (i / n) * span;
    pts.push([Math.cos(a) * rx, Math.sin(a) * rz]);
  }
  return pts;
}
