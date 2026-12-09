import type { Season } from "@/content/gifts";
import { windAt, type TimeOfDay } from "./garden-world";

/** The garden's sound, made in the browser with no audio files: wind that rises with the same gusts the
    trees bend to, a few birds by day, crickets at night. It only starts after the visitor turns it on. */
export type GardenSound = { setScene(light: TimeOfDay, season: Season): void; stop(): void };

export function startGardenSound(light: TimeOfDay, season: Season): GardenSound | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const ac = new AC();
  void ac.resume();
  const master = ac.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.9, ac.currentTime + 2.5);
  master.connect(ac.destination);

  // wind: soft brown noise through a band-pass filter that opens up in a gust
  const len = ac.sampleRate * 4;
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2;
    }
    // fade the loop point so it never clicks
    for (let i = 0; i < 2000; i++) {
      const k = i / 2000;
      d[i] *= k;
      d[len - 1 - i] *= k;
    }
  }
  const noise = ac.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const band = ac.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.7;
  const windGain = ac.createGain();
  windGain.gain.value = 0;
  noise.connect(band).connect(windGain).connect(master);
  noise.start();

  let scene = { light, season };
  const t0 = performance.now();
  const tick = window.setInterval(() => {
    const w = windAt((performance.now() - t0) / 1000);
    const now = ac.currentTime;
    const base = scene.season === "winter" ? 0.5 : 0.36;
    windGain.gain.setTargetAtTime(base * (0.25 + w * 0.65), now, 0.4);
    band.frequency.setTargetAtTime(260 + w * 520, now, 0.5);
  }, 120);

  const chirp = (at: number, pan: number, pitch: number) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    o.type = "sine";
    const notes = 2 + Math.floor(Math.random() * 3);
    g.gain.setValueAtTime(0, at);
    for (let n = 0; n < notes; n++) {
      const s = at + n * 0.13;
      o.frequency.setValueAtTime(pitch * 0.85, s);
      o.frequency.exponentialRampToValueAtTime(pitch * 1.35, s + 0.05);
      o.frequency.exponentialRampToValueAtTime(pitch, s + 0.1);
      g.gain.linearRampToValueAtTime(0.05, s + 0.015);
      g.gain.linearRampToValueAtTime(0, s + 0.1);
    }
    o.connect(g).connect(p).connect(master);
    o.start(at);
    o.stop(at + notes * 0.13 + 0.1);
  };

  const cricket = (at: number, pan: number) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    o.frequency.value = 4200 + Math.random() * 500;
    g.gain.setValueAtTime(0, at);
    for (let n = 0; n < 3; n++) {
      const s = at + n * 0.055;
      g.gain.linearRampToValueAtTime(0.012, s + 0.008);
      g.gain.linearRampToValueAtTime(0, s + 0.035);
    }
    o.connect(g).connect(p).connect(master);
    o.start(at);
    o.stop(at + 0.25);
  };

  // birds and crickets, scheduled a little ahead at uneven gaps
  let nextBird = ac.currentTime + 1.5;
  let nextCricket = ac.currentTime + 0.5;
  const life = window.setInterval(() => {
    const now = ac.currentTime;
    const { light: l, season: s } = scene;
    const birds = l === "night" ? 0 : l === "dusk" ? 0.4 : s === "winter" ? 0.35 : 1;
    while (birds && nextBird < now + 1) {
      if (Math.random() < birds) chirp(nextBird, Math.random() * 1.6 - 0.8, 2600 + Math.random() * 1600);
      nextBird += 2.5 + Math.random() * 6 / birds;
    }
    if (!birds) nextBird = now + 2;
    const crickets = s === "winter" ? 0 : l === "night" ? 1 : l === "dusk" ? 0.45 : 0;
    while (crickets && nextCricket < now + 1) {
      if (Math.random() < crickets) cricket(nextCricket, Math.random() * 1.4 - 0.7);
      nextCricket += 0.35 + Math.random() * 0.5;
    }
    if (!crickets) nextCricket = now + 1;
  }, 400);

  return {
    setScene(l, s) {
      scene = { light: l, season: s };
    },
    stop() {
      window.clearInterval(tick);
      window.clearInterval(life);
      master.gain.setTargetAtTime(0, ac.currentTime, 0.3);
      window.setTimeout(() => void ac.close(), 1200);
    },
  };
}
