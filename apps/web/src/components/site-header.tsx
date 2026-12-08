"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { nav, site } from "@/lib/site";
import { BrandMark } from "./brand-mark";

/** Floating glass nav. Light text over the night hero, light glass once the page scrolls into paper sections. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [overDark, setOverDark] = useState(true);
  const [hidden, setHidden] = useState(false);
  // a full screen scene (the memorial garden) hides the menu until the visitor asks for it
  const [immersive, setImmersive] = useState(false);
  const [peek, setPeek] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Every page opens on a night hero; switch to the light style once it has scrolled past.
  useEffect(() => {
    let raf = 0;
    let last = window.scrollY;
    const darkEls = Array.from(document.querySelectorAll<HTMLElement>("[data-dark]"));
    const fullEls = Array.from(document.querySelectorAll<HTMLElement>("[data-immersive]"));
    const check = () => {
      const probe = 40;
      setOverDark(darkEls.some((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= probe && r.bottom >= probe;
      }));
      const vh = window.innerHeight;
      const inScene = fullEls.some((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= vh * 0.25 && r.bottom >= vh * 0.75;
      });
      setImmersive(inScene);
      if (!inScene) setPeek(false);
      const y = window.scrollY;
      setHidden(y > 400 && y > last + 4);
      if (y < last - 4) setHidden(false);
      last = y;
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(check);
    };
    const onPeek = () => setPeek((v) => !v);
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    // jumps that skip scroll events (scrollIntoView, smooth scroll) still update the menu
    const io = new IntersectionObserver(() => check(), { threshold: [0, 0.25, 0.5, 0.75, 1] });
    fullEls.forEach((el) => io.observe(el));
    window.addEventListener("tw:peek", onPeek);
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
      window.removeEventListener("tw:peek", onPeek);
      cancelAnimationFrame(raf);
    };
  }, [pathname]);

  const dark = overDark && !open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 px-4 pt-3 transition-transform duration-500 ease-[var(--ease-soft)] ${(immersive ? !peek : hidden) && !open ? "-translate-y-24" : "translate-y-0"}`}
    >
      <nav
        aria-label="Main"
        className={`mx-auto flex w-fit max-w-full items-center gap-4 rounded-full border py-2 pl-4 pr-2 transition-colors duration-500 ease-[var(--ease-soft)] ${
          dark
            ? "border-white/10 bg-ink-deep/90 shadow-[0_10px_40px_rgba(0,0,0,0.3)]"
            : "border-white/60 bg-cream/90 shadow-[0_8px_24px_rgba(58,34,69,0.1)]"
        }`}
      >
        <Link href="/" className="flex items-center gap-2 rounded-lg px-1 py-1" aria-label={`${site.name} home`}>
          <BrandMark className="h-7 w-7" tone={dark ? "light" : "dark"} />
          <span className={`font-[family-name:var(--font-display)] text-2xl leading-none transition-colors duration-500 ${dark ? "text-paper" : "text-ink"}`}>
            {site.name}
          </span>
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 body-5 transition-colors duration-300 ease-[var(--ease-soft)] ${
                    dark
                      ? active
                        ? "bg-white/10 text-paper"
                        : "text-paper/70 hover:bg-white/10 hover:text-paper"
                      : active
                        ? "bg-sage-soft text-sage-deep"
                        : "text-muted hover:bg-sage-soft"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/create"
          className={`hidden rounded-full px-4 py-2 button-sm transition-all duration-300 ease-[var(--ease-soft)] hover:-translate-y-px active:scale-[0.98] md:inline-block ${
            dark ? "bg-glow text-ink shadow-[0_0_24px_rgba(246,194,122,0.35)]" : "bg-ink text-cream"
          }`}
        >
          Create a memorial
        </Link>
        <button
          type="button"
          className="relative h-10 w-10 rounded-xl md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span
            className={`absolute left-3 right-3 top-[15px] h-0.5 rounded transition-all duration-500 ease-[var(--ease-soft)] ${dark ? "bg-paper" : "bg-ink"} ${
              open ? "translate-y-[4px] rotate-45" : ""
            }`}
          />
          <span
            className={`absolute left-3 right-3 top-[23px] h-0.5 rounded transition-all duration-500 ease-[var(--ease-soft)] ${dark ? "bg-paper" : "bg-ink"} ${
              open ? "-translate-y-[4px] -rotate-45" : ""
            }`}
          />
        </button>
      </nav>

      <div id="mobile-menu" hidden={!open} className="fixed inset-0 top-0 z-[-1] bg-paper px-6 pt-24 md:hidden">
        <ul className="flex flex-col gap-2">
          {[...nav, { href: "/create", label: "Create a memorial" }, { href: "/account", label: "Your memorials" }].map((item, i) => (
            <li
              key={item.href}
              style={{ transitionDelay: `${Math.min(i * 60, 340)}ms` }}
              className={`transition-all duration-500 ease-[var(--ease-soft)] ${open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
            >
              <Link href={item.href} className="block rounded-xl px-3 py-3 font-[family-name:var(--font-display)] text-4xl text-ink hover:bg-sage-soft">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
