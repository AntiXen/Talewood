"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { centerpieces, flowerVariants, gifts as giftCatalogue, type CenterpieceId, type FlowerVariant, type GiftKind, type Season } from "@/content/gifts";
import type { GiftSpec } from "@/components/garden3d/gifts3d";
import type { Facing, GardenScene, Mood, Occasion } from "@/components/garden3d/scene";
import { VisitorUI } from "./visitor-ui";

// The gifts of the reference painting (frame 1), placed where it has them: four brass lanterns and
// candles on the terrace, a posy at the stone, the bench under the rose arch and the birdbath.
// The stone stands at (0, -2.61); see storybook.ts for how these were measured off the picture.
const DEMO: GiftSpec[] = [
  { id: "lt1", kind: "porchlight", x: -1.04, z: -1.1 },
  { id: "lt2", kind: "porchlight", x: -0.7, z: -1.89 },
  { id: "lt3", kind: "porchlight", x: 0.68, z: -1.89 },
  { id: "lt4", kind: "porchlight", x: 1.1, z: -1.1 },
  { id: "c1", kind: "candle", x: -0.43, z: -1.94 },
  { id: "c2", kind: "tealight", x: -0.25, z: -1.69 },
  { id: "c3", kind: "tealight", x: 0.23, z: -1.79 },
  { id: "c4", kind: "candle", x: 0.44, z: -1.99 },
  { id: "bn", kind: "bench", variant: "wooden", x: -4.05, z: -2.06, rot: 0.52 },
  { id: "bb", kind: "birdbath", x: 3.14, z: 0.92 },
];

const chip = (on: boolean) =>
  `h-8 rounded-full px-3 text-xs font-semibold transition-colors ${on ? "bg-[#3a2245] text-[#fbf5ec]" : "bg-white/70 text-[#3a2245] hover:bg-white"}`;

export function GardenLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<GardenScene | null>(null);
  const [ready, setReady] = useState(0);
  // bumped when the GPU drops the WebGL context, which remounts the canvas and the scene
  const [gen, setGen] = useState(0);
  const [pr, setPr] = useState(1);
  const [mood, setMood] = useState<Mood>("golden");
  const [season, setSeason] = useState<Season>("summer");
  const [rain, setRain] = useState(false);
  const [occasion, setOccasion] = useState<Occasion>(null);
  const [visitors, setVisitors] = useState(2);
  // what a visitor sees, or the designer's panel with every control
  const [view, setView] = useState<"visitor" | "designer">("visitor");
  const [placed, setPlaced] = useState<{ n: number; choice: { kind: GiftKind; variant?: FlowerVariant } | null }>({ n: 0, choice: null });
  const [cp, setCp] = useState<CenterpieceId>("headstone");
  const [face, setFace] = useState<Facing>("front");
  const [name, setName] = useState("MAPLE");
  const [list, setList] = useState<GiftSpec[]>(DEMO);
  const [placing, setPlacing] = useState<{ kind: GiftKind; variant?: FlowerVariant } | null>(null);
  const [variant, setVariant] = useState<FlowerVariant>("rose");
  const [days, setDays] = useState(7);
  const [panel, setPanel] = useState(true);
  const [fps, setFps] = useState(0);

  useEffect(() => {
    let alive = true;
    let s: GardenScene | null = null;
    (async () => {
      const { GardenScene } = await import("@/components/garden3d/scene");
      if (!alive || !canvas.current) return;
      const low = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
      s = new GardenScene(canvas.current, {
        name: "MAPLE",
        centerpiece: "headstone",
        cp: { x: 0, z: 0.1, face: "front" },
        gifts: DEMO,
        season: "summer",
        mood: "golden",
        rain: 0,
        quality: low ? "low" : "high",
        tree: ((t) => (t === "oak" || t === "willow" || t === "grand" ? t : "oak3d"))(new URLSearchParams(location.search).get("tree")),
      });
      s.onContextLost = () => setGen((g) => g + 1);
      scene.current = s;
      (window as unknown as { __garden?: GardenScene }).__garden = s;
      setReady((r) => r + 1);
    })();
    // a rough frame counter, for review only
    let frames = 0,
      last = performance.now(),
      id = 0;
    const tick = () => {
      frames++;
      const now = performance.now();
      if (now - last > 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        if (s) setPr(s.stats.pr);
        frames = 0;
        last = now;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(id);
      s?.dispose();
    };
  }, [gen]);

  useEffect(() => scene.current?.setMood(mood), [mood, ready]);
  useEffect(() => scene.current?.setSeason(season), [season, ready]);
  useEffect(() => scene.current?.setRain(rain ? 0.3 : 0), [rain, ready]);
  useEffect(() => scene.current?.setOccasion(occasion), [occasion, ready]);
  useEffect(() => scene.current?.setVisitors(visitors), [visitors, ready]);
  useEffect(() => scene.current?.setCenterpiece(cp, name, { x: 0, z: 0.1, face }), [cp, face, name, ready]);
  useEffect(() => scene.current?.setGifts(list), [list, ready]);

  const place = useCallback(
    (x: number, z: number) => {
      const s = scene.current;
      if (!s || !placing) return;
      const g = s.ghostState();
      setList((l) => [
        ...l,
        { id: "g" + Date.now(), kind: placing.kind, variant: placing.variant, x, z, rot: g?.rot ?? 0, growth: placing.kind === "flower" ? Math.min(1, days / 7) : 1, seed: Date.now() % 9973 },
      ]);
      s.stopPlacing();
      setPlaced((p) => ({ n: p.n + 1, choice: placing }));
      setPlacing(null);
    },
    [placing, days],
  );
  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.onPlace = place;
  }, [place, ready]);
  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    if (placing) {
      s.startPlacing(placing.kind, placing.variant);
      s.controls.enableRotate = true;
    } else s.stopPlacing();
  }, [placing, ready]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!placing) return;
      if (e.key === "r" || e.key === "R") scene.current?.rotateGhost(Math.PI / 8);
      if (e.key === "Escape") setPlacing(null);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [placing]);

  return (
    <div className="fixed inset-0 z-[200] bg-black">
      <canvas key={gen} ref={canvas} className="h-full w-full touch-none" style={{ cursor: placing ? "crosshair" : "grab" }} />
      {!ready ? <div className="absolute inset-0 grid place-items-center text-sm text-white/70">Growing the garden…</div> : null}

      {view === "visitor" && ready ? (
        <>
          <VisitorUI
            name={name}
            giftCount={list.length}
            visitors={visitors}
            mood={mood}
            setMood={setMood}
            season={season}
            setSeason={setSeason}
            placing={placing}
            onPlace={(c) => setPlacing({ kind: c.kind, variant: c.variant })}
            onCancelPlacing={() => setPlacing(null)}
            onExplore={() => scene.current?.resetView()}
            onCustomize={() => {
              setView("designer");
              setPanel(true);
            }}
            placed={placed}
          />
          <button
            onClick={() => setView("designer")}
            className="absolute right-4 top-[124px] rounded-full bg-black/30 px-2.5 py-1 text-[11px] text-white/75 backdrop-blur hover:text-white sm:right-8 sm:top-[84px]"
          >
            {fps} fps · Designer panel
          </button>
        </>
      ) : null}

      {view === "designer" ? (
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3">
        <p className="pointer-events-auto rounded-full bg-black/35 px-3 py-1.5 text-xs text-white/85 backdrop-blur">
          Drag to look around (270°) · scroll or pinch to zoom {placing ? "· click the lawn to place · R to turn · Esc to cancel" : ""}
        </p>
        <div className="pointer-events-auto flex items-center gap-2">
          <span className="rounded-full bg-black/35 px-2.5 py-1 text-[11px] text-white/70">{fps} fps · {pr}x</span>
          <button className={chip(false)} onClick={() => scene.current?.resetView()}>
            Reset view
          </button>
          <button className={chip(panel)} onClick={() => setPanel((p) => !p)}>
            {panel ? "Hide panel" : "Show panel"}
          </button>
          <button className={chip(false)} onClick={() => setView("visitor")}>
            Visitor view
          </button>
        </div>
      </div>
      ) : null}

      {view === "designer" && panel ? (
        <div className="absolute bottom-3 left-3 max-h-[70vh] w-[min(380px,calc(100vw-24px))] overflow-y-auto rounded-2xl bg-white/80 p-4 text-[#3a2245] shadow-xl backdrop-blur-md">
          <p className="text-[11px] font-semibold uppercase tracking-widest opacity-60">Preview controls</p>
          <Row label="Time">
            {(["day", "golden", "dusk", "night"] as const).map((m) => (
              <button key={m} className={chip(mood === m)} onClick={() => setMood(m)}>
                {m}
              </button>
            ))}
          </Row>
          <Row label="Season">
            {(["spring", "summer", "autumn", "winter"] as const).map((m) => (
              <button key={m} className={chip(season === m)} onClick={() => setSeason(m)}>
                {m}
              </button>
            ))}
          </Row>
          <Row label="Weather">
            <button className={chip(!rain)} onClick={() => setRain(false)}>
              clear
            </button>
            <button className={chip(rain)} onClick={() => setRain(true)}>
              rain
            </button>
          </Row>
          <Row label="Occasion">
            {([null, "birthday", "anniversary"] as const).map((m) => (
              <button key={m ?? "none"} className={chip(occasion === m)} onClick={() => setOccasion(m)}>
                {m ?? "ordinary day"}
              </button>
            ))}
          </Row>
          <Row label="Others here">
            {[0, 1, 3].map((n) => (
              <button key={n} className={chip(visitors === n)} onClick={() => setVisitors(n)}>
                {n}
              </button>
            ))}
          </Row>
          <Row label="Resting place">
            <select className="h-8 rounded-full bg-white/80 px-3 text-xs" value={cp} onChange={(e) => setCp(e.target.value as CenterpieceId)}>
              {centerpieces.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {(["left", "front", "right"] as const).map((f) => (
              <button key={f} className={chip(face === f)} onClick={() => setFace(f)}>
                {f}
              </button>
            ))}
          </Row>
          <Row label="Name">
            <input className="h-8 w-40 rounded-full bg-white/80 px-3 text-xs" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
          </Row>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest opacity-60">Leave a gift</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {flowerVariants.map((v) => (
              <button key={v.id} className={chip(variant === v.id)} onClick={() => setVariant(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs">
            Planted {days} day{days === 1 ? "" : "s"} ago
            <input type="range" min={0} max={7} step={0.5} value={days} onChange={(e) => setDays(Number(e.target.value))} className="flex-1" />
          </label>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {giftCatalogue.map((g) => (
              <button
                key={g.kind}
                className={`rounded-xl px-2 py-2 text-left text-[11px] leading-tight ${placing?.kind === g.kind ? "bg-[#3a2245] text-white" : "bg-white/70 hover:bg-white"}`}
                onClick={() => setPlacing(placing?.kind === g.kind ? null : { kind: g.kind, variant: g.kind === "flower" ? variant : undefined })}
              >
                {g.label}
                {g.premium ? <span className="block opacity-60">special</span> : null}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button className={chip(false)} onClick={() => setList((l) => l.slice(0, -1))}>
              Remove last
            </button>
            <button className={chip(false)} onClick={() => setList([])}>
              Clear all
            </button>
            <button className={chip(false)} onClick={() => setList(DEMO)}>
              Example set
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <p className="mb-1 text-[11px] opacity-60">{label}</p>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}
