"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FlowerVariant, GiftKind, Season } from "@/content/gifts";
import type { StyMood, StylizedGarden } from "@/components/garden-sty/garden";
import type { StyGift } from "@/components/garden-sty/gifts";
import { VisitorUI } from "./visitor-ui";

// A few gifts already left, so the garden looks visited. The lanterns, candles, bench under the
// rose arch and the birdbath are part of the garden itself.
const DEMO: StyGift[] = [
  { id: "d1", kind: "flower", variant: "sunflower", x: 1.55, z: 0.15, growth: 1 },
  { id: "d2", kind: "flower", variant: "tulip", x: -1.5, z: 0.35, growth: 1 },
  { id: "d3", kind: "ball", x: 0.85, z: 0.75 },
  { id: "d4", kind: "pinwheel", x: -2.2, z: -0.4 },
  { id: "d5", kind: "heart", x: -0.75, z: 0.95, rot: 0.3 },
];

type Choice = { kind: GiftKind; variant?: FlowerVariant };

export function StyLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const garden = useRef<StylizedGarden | null>(null);
  const [ready, setReady] = useState(false);
  const [gen, setGen] = useState(0);
  const [mood, setMood] = useState<StyMood>("day");
  const [season, setSeason] = useState<Season>("summer");
  const [name, setName] = useState("MAPLE");
  const [list, setList] = useState<StyGift[]>(DEMO);
  const [placing, setPlacing] = useState<Choice | null>(null);
  const [placed, setPlaced] = useState<{ n: number; choice: Choice | null }>({ n: 0, choice: null });
  const [fps, setFps] = useState(0);

  useEffect(() => {
    let alive = true;
    let g: StylizedGarden | null = null;
    const qs = new URLSearchParams(location.search);
    const n = qs.get("name");
    if (n) setName(n.slice(0, 24));
    (async () => {
      const { StylizedGarden } = await import("@/components/garden-sty/garden");
      if (!alive || !canvas.current) return;
      const low = qs.get("q") === "low" || window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
      g = new StylizedGarden(canvas.current, { name: n || "MAPLE", mood: "day", quality: low ? "low" : "high" });
      g.onContextLost = () => setGen((x) => x + 1);
      garden.current = g;
      (window as unknown as { __garden?: StylizedGarden }).__garden = g;
      setReady(true);
    })();
    let frames = 0,
      last = performance.now(),
      id = 0;
    const tick = () => {
      frames++;
      const now = performance.now();
      if (now - last > 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(id);
      g?.dispose();
      garden.current = null;
      setReady(false);
    };
  }, [gen]);

  useEffect(() => garden.current?.setMood(mood), [mood, ready]);
  useEffect(() => garden.current?.setSeason(season), [season, ready]);
  useEffect(() => garden.current?.setName(name), [name, ready]);
  useEffect(() => garden.current?.setGifts(list), [list, ready]);

  const place = useCallback(
    (x: number, z: number) => {
      const g = garden.current;
      if (!g || !placing) return;
      const rot = g.ghostState()?.rot ?? 0;
      setList((l) => [...l, { id: "g" + Date.now(), kind: placing.kind, variant: placing.variant, x, z, rot, growth: 1, seed: Date.now() % 9973 }]);
      g.stopPlacing();
      setPlaced((p) => ({ n: p.n + 1, choice: placing }));
      setPlacing(null);
    },
    [placing],
  );
  useEffect(() => {
    if (garden.current) garden.current.onPlace = place;
  }, [place, ready]);
  useEffect(() => {
    const g = garden.current;
    if (!g) return;
    if (placing) g.startPlacing(placing.kind, placing.variant);
    else g.stopPlacing();
  }, [placing, ready]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!placing) return;
      if (e.key === "r" || e.key === "R") garden.current?.rotateGhost(Math.PI / 8);
      if (e.key === "Escape") setPlacing(null);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [placing]);

  return (
    <div className="fixed inset-0 z-[200] bg-black">
      <canvas key={gen} ref={canvas} className="h-full w-full touch-none" style={{ cursor: placing ? "crosshair" : "grab" }} />
      {!ready ? <div className="absolute inset-0 grid place-items-center text-sm text-white/70">Growing the garden…</div> : null}
      {ready ? (
        <>
          <VisitorUI
            name={name}
            giftCount={list.length}
            visitors={0}
            mood={mood}
            setMood={setMood}
            season={season}
            setSeason={setSeason}
            placing={placing}
            onPlace={(c) => setPlacing({ kind: c.kind, variant: c.variant })}
            onCancelPlacing={() => setPlacing(null)}
            onExplore={() => garden.current?.resetView()}
            placed={placed}
          />
          <span className="pointer-events-none absolute bottom-2 right-3 rounded-full bg-black/30 px-2 py-0.5 text-[10px] text-white/60">{fps} fps</span>
        </>
      ) : null}
    </div>
  );
}
