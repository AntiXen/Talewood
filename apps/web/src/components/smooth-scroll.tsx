"use client";

import Lenis from "lenis";
import { useEffect } from "react";

/** Weighted, eased page scrolling. Skipped entirely for people who prefer reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.14, smoothWheel: true, wheelMultiplier: 1, anchors: { offset: -96 } });
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // full screen panels (the garden gift picker) hold the page still while they are open
    const lock = () => lenis.stop();
    const unlock = () => lenis.start();
    window.addEventListener("tw:scroll-lock", lock);
    window.addEventListener("tw:scroll-unlock", unlock);
    return () => {
      window.removeEventListener("tw:scroll-lock", lock);
      window.removeEventListener("tw:scroll-unlock", unlock);
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
  return null;
}
