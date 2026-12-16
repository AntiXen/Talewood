"use client";

import { useEffect, useRef, useState } from "react";
import type { StyMood, StylizedGarden } from "@/components/garden-sty/garden";

const MOODS: { id: StyMood; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "golden", label: "Golden hour" },
  { id: "dusk", label: "Dusk" },
  { id: "night", label: "Night" },
];

const chip = (on: boolean) =>
  `h-8 rounded-full px-3 text-xs font-semibold transition-colors ${on ? "bg-[#3a2245] text-[#fbf5ec]" : "bg-white/75 text-[#3a2245] hover:bg-white"}`;

export function StyLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const garden = useRef<StylizedGarden | null>(null);
  const [ready, setReady] = useState(false);
  const [gen, setGen] = useState(0);
  const [mood, setMood] = useState<StyMood>("day");
  const [name, setName] = useState("MAPLE");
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
      g = new StylizedGarden(canvas.current, { name: n || "MAPLE", mood, quality: low ? "low" : "high" });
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
    };
    // the scene is rebuilt only when the GPU drops the context
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gen]);

  useEffect(() => garden.current?.setMood(mood), [mood, ready]);
  useEffect(() => garden.current?.setName(name), [name, ready]);

  return (
    <div className="fixed inset-0 z-[200] bg-black">
      <canvas key={gen} ref={canvas} className="h-full w-full touch-none" style={{ cursor: "grab" }} />
      {!ready ? <div className="absolute inset-0 grid place-items-center text-sm text-white/70">Growing the garden…</div> : null}
      {ready ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-5">
            <div className="pointer-events-auto rounded-2xl bg-white/75 px-4 py-2 text-[#3a2245] shadow-lg backdrop-blur">
              <p className="text-[11px] uppercase tracking-widest opacity-60">In loving memory of</p>
              <p className="text-lg font-semibold capitalize">{name.toLowerCase()}</p>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <span className="rounded-full bg-black/35 px-2.5 py-1 text-[11px] text-white/75">{fps} fps</span>
              <button className={chip(false)} onClick={() => garden.current?.resetView()}>
                Reset view
              </button>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-4">
            <p className="rounded-full bg-black/30 px-3 py-1 text-[11px] text-white/80 backdrop-blur">Drag to look around · scroll or pinch to zoom</p>
            <div className="flex flex-wrap justify-center gap-1.5 rounded-full bg-white/40 p-1.5 backdrop-blur">
              {MOODS.map((m) => (
                <button key={m.id} className={chip(mood === m.id)} onClick={() => setMood(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
