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

export function Stars({ count = 70, seed = 7 }: { count?: number; seed?: number }) {
  const r = seeded(seed);
  const stars = Array.from({ length: count }, () => ({ x: r() * 100, y: r() * 62, s: r() * 1.6 + 0.4, d: r() * 4 }));
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
      {stars.map((st, i) => (
        <circle
          key={i}
          cx={`${st.x}%`}
          cy={`${st.y}%`}
          r={st.s}
          fill="#fffaf0"
          className="tw-twinkle"
          style={{ animationDelay: `${st.d}s`, animationDuration: `${3 + st.d}s` }}
        />
      ))}
    </svg>
  );
}

/** Paper lanterns drifting up through the scene. */
export function RisingLanterns({ count = 12, seed = 3 }: { count?: number; seed?: number }) {
  const r = seeded(seed);
  const lanterns = Array.from({ length: count }, () => ({
    left: 4 + r() * 92,
    size: 14 + r() * 22,
    dur: 22 + r() * 26,
    delay: -r() * 40,
    blur: r() > 0.7,
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {lanterns.map((l, i) => (
        <div
          key={i}
          className="tw-lantern absolute bottom-[-12%]"
          style={{ left: `${l.left}%`, animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s`, filter: l.blur ? "blur(1.5px)" : undefined }}
        >
          <Lantern size={l.size} />
        </div>
      ))}
    </div>
  );
}

export function Lantern({ size = 24 }: { size?: number }) {
  return (
    <span className="relative block" style={{ width: size, height: size * 1.3 }}>
      <span
        className="tw-flicker absolute rounded-full"
        style={{
          inset: -size * 0.9,
          background: "radial-gradient(circle, rgba(242,196,109,0.55), rgba(242,196,109,0.12) 45%, transparent 70%)",
        }}
      />
      <span
        className="absolute inset-0 rounded-[38%]"
        style={{ background: "linear-gradient(180deg, #ffe7b0, #f2b85a 55%, #d9863a)", boxShadow: "0 0 18px rgba(242,196,109,0.75)" }}
      />
      <span className="absolute inset-x-[30%] bottom-[-6%] h-[10%] rounded-full bg-[#7a4a1f]" />
    </span>
  );
}

/** Soft fireflies on a canvas, drifting and pulsing. Pauses off screen. */
export function Fireflies({ density = 38 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      r: Math.random() * 1.6 + 0.8,
    }));
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    function tick() {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      for (const f of flies) {
        f.p += 0.02;
        f.vx += (Math.random() - 0.5) * 0.02;
        f.vy += (Math.random() - 0.5) * 0.02;
        f.vx *= 0.98;
        f.vy *= 0.98;
        f.x += f.vx;
        f.y += f.vy;
        if (f.x < -10) f.x = w + 10;
        if (f.x > w + 10) f.x = -10;
        if (f.y < h * 0.25) f.vy += 0.01;
        if (f.y > h + 10) f.y = h * 0.4;
        const a = 0.35 + Math.sin(f.p) * 0.35;
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 7);
        g.addColorStop(0, `rgba(255,226,150,${a})`);
        g.addColorStop(1, "rgba(255,226,150,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      if (visible) raf = requestAnimationFrame(tick);
    }
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [density]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
