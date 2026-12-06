"use client";

import { useEffect, useRef } from "react";

/* Deterministic pseudo random so server and client markup match. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Star field. Stars are drawn once as static SVG; twinkling is done by fading three whole
 * layers in turn, which the GPU composites without repainting a single star.
 */
export function Stars({ count = 70, seed = 7 }: { count?: number; seed?: number }) {
  const r = seeded(seed);
  const stars = Array.from({ length: count }, () => ({ x: r() * 100, y: r() * 62, s: r() * 1.4 + 0.4, l: r() > 0.75 ? 1 : 0 }));
  return (
    <div className="absolute inset-0" aria-hidden="true">
      {[0, 1].map((layer) => (
        <svg
          key={layer}
          className={`absolute inset-0 h-full w-full ${layer > 0 ? "tw-twinkle" : ""}`}
          style={layer > 0 ? { animationDelay: `${layer * 1.6}s`, animationDuration: `${4 + layer}s`, willChange: "opacity" } : undefined}
          preserveAspectRatio="none"
        >
          {stars
            .filter((st) => st.l === layer)
            .map((st, i) => (
              <circle key={i} cx={`${st.x}%`} cy={`${st.y}%`} r={st.s} fill="#fffaf0" opacity={layer === 0 ? 0.7 : 1} />
            ))}
        </svg>
      ))}
    </div>
  );
}

/** Paper lanterns drifting up through the scene. Transform only, so they stay on the GPU. */
export function RisingLanterns({ count = 8, seed = 3 }: { count?: number; seed?: number }) {
  const r = seeded(seed);
  const lanterns = Array.from({ length: count }, () => ({
    left: 4 + r() * 92,
    size: 14 + r() * 20,
    dur: 26 + r() * 26,
    delay: -r() * 40,
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {lanterns.map((l, i) => (
        <div
          key={i}
          className="tw-lantern absolute bottom-[-12%]"
          style={{ left: `${l.left}%`, animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }}
        >
          <Lantern size={l.size} />
        </div>
      ))}
    </div>
  );
}

/** One lantern: a single element with its glow baked into the background, no animated filters. */
export function Lantern({ size = 24 }: { size?: number }) {
  const g = size * 2.8;
  return (
    <span className="relative block" style={{ width: size, height: size * 1.3 }}>
      <span
        className="absolute rounded-full"
        style={{
          width: g,
          height: g,
          left: (size - g) / 2,
          top: (size * 1.3 - g) / 2,
          background: "radial-gradient(circle, rgba(242,196,109,0.6) 0%, rgba(242,196,109,0.22) 30%, transparent 66%)",
        }}
      />
      <span className="absolute inset-0 rounded-[38%]" style={{ background: "linear-gradient(180deg, #ffe7b0, #f2b85a 55%, #d9863a)", boxShadow: "0 0 18px rgba(242,196,109,0.8)" }} />
      <span className="absolute inset-x-[30%] bottom-[-6%] h-[10%] rounded-full bg-[#7a4a1f]" />
    </span>
  );
}

/** Fireflies on a canvas. The glow is pre-rendered once and stamped, and drawing pauses off screen. */
export function Fireflies({ density = 24 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 32;
    const sctx = sprite.getContext("2d")!;
    const sg = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    sg.addColorStop(0, "rgba(255,226,150,1)");
    sg.addColorStop(0.3, "rgba(255,226,150,0.45)");
    sg.addColorStop(1, "rgba(255,226,150,0)");
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 32, 32);

    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const flies = Array.from({ length: density }, () => ({
      x: Math.random() * w,
      y: h * 0.35 + Math.random() * h * 0.65,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.2,
      p: Math.random() * Math.PI * 2,
      s: Math.random() * 10 + 10,
    }));
    let raf = 0;
    let visible = false;
    let lastT = 0;
    const tick = (t: number) => {
      if (!visible) return;
      raf = requestAnimationFrame(tick);
      if (t - lastT < 32) return; // about 30 fps is plenty for drifting lights
      lastT = t;
      ctx.clearRect(0, 0, w, h);
      for (const f of flies) {
        f.p += 0.04;
        f.vx = (f.vx + (Math.random() - 0.5) * 0.03) * 0.98;
        f.vy = (f.vy + (Math.random() - 0.5) * 0.03) * 0.98;
        f.x += f.vx * 2;
        f.y += f.vy * 2;
        if (f.x < -10) f.x = w + 10;
        if (f.x > w + 10) f.x = -10;
        if (f.y < h * 0.25) f.vy += 0.02;
        if (f.y > h + 10) f.y = h * 0.4;
        ctx.globalAlpha = 0.35 + Math.sin(f.p) * 0.35;
        ctx.drawImage(sprite, f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
      }
      ctx.globalAlpha = 1;
    };
    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (visible && !was) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    window.addEventListener("resize", resize);
    return () => {
      visible = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [density]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
