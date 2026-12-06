"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { nav, site } from "@/lib/site";
import { LanternMark } from "./lantern-mark";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 px-4 pt-3">
      <nav
        aria-label="Main"
        className="mx-auto flex w-fit max-w-full items-center gap-4 rounded-2xl border border-line/80 bg-surface/80 px-3 py-2 shadow-[0_8px_24px_rgba(28,27,24,0.06)] backdrop-blur-md"
      >
        <Link href="/" className="flex items-center gap-2 rounded-lg px-1 py-1" aria-label={`${site.name} home`}>
          <LanternMark className="h-6 w-6" />
          <span className="title-3 text-ink">{site.name}</span>
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 body-5 transition-colors duration-300 ease-[var(--ease-soft)] hover:bg-sage-soft ${
                    active ? "bg-sage-soft text-sage-deep" : "text-muted"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/#waitlist"
          className="hidden rounded-xl bg-ink px-3 py-2 button-sm text-paper transition-transform duration-300 ease-[var(--ease-soft)] hover:-translate-y-px active:scale-[0.98] md:inline-block"
        >
          Save my place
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
            className={`absolute left-3 right-3 top-[15px] h-0.5 rounded bg-ink transition-transform duration-500 ease-[var(--ease-soft)] ${
              open ? "translate-y-[4px] rotate-45" : ""
            }`}
          />
          <span
            className={`absolute left-3 right-3 top-[23px] h-0.5 rounded bg-ink transition-transform duration-500 ease-[var(--ease-soft)] ${
              open ? "-translate-y-[4px] -rotate-45" : ""
            }`}
          />
        </button>
      </nav>

      <div
        id="mobile-menu"
        hidden={!open}
        className="fixed inset-0 top-0 z-[-1] bg-paper/95 px-6 pt-24 backdrop-blur-xl md:hidden"
      >
        <ul className="flex flex-col gap-2">
          {[...nav, { href: "/#waitlist", label: "Save my place" }].map((item, i) => (
            <li
              key={item.href}
              style={{ transitionDelay: `${Math.min(i * 60, 340)}ms` }}
              className={`transition-all duration-500 ease-[var(--ease-soft)] ${open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
            >
              <Link href={item.href} className="block rounded-xl px-3 py-3 heading-5 text-ink hover:bg-sage-soft">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
