import Link from "next/link";
import { footerNav, site } from "@/lib/site";
import { BrandMark } from "./brand-mark";
import { Stars } from "./night-sky";

export function SiteFooter() {
  return (
    <footer data-dark className="grain relative isolate overflow-hidden bg-night text-paper">
      <div className="absolute inset-0 -z-10 opacity-60" aria-hidden="true">
        <Stars count={40} seed={21} />
      </div>
      <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-12 pt-24 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark className="h-8 w-8" tone="light" />
            <span className="font-[family-name:var(--font-display)] text-3xl leading-none">{site.name}</span>
          </Link>
          <p className="mt-5 body-6 text-paper/60">
            A quiet place to remember the dogs, cats and companions who shaped our lives. Built with care by {site.company}.
          </p>
          <p className="mt-4 body-6">
            <a className="text-glow underline-offset-4 hover:underline" href={`mailto:${site.email}`}>
              {site.email}
            </a>
          </p>
        </div>
        {footerNav.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="caption-3 uppercase tracking-[0.2em] text-paper/40">{col.title}</p>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="body-6 text-paper/75 transition-colors duration-300 hover:text-glow">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="mx-auto max-w-6xl overflow-hidden px-6" aria-hidden="true">
        <p className="select-none whitespace-nowrap font-[family-name:var(--font-display)] text-[22vw] leading-[0.8] tracking-tight text-paper/[0.06] md:text-[16rem]">
          {site.name}
        </p>
      </div>

      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-6 py-6 caption-5 text-paper/50">
          © {new Date().getFullYear()} {site.name}. Nothing you share here is ever sold or shown to advertisers.
        </p>
      </div>
    </footer>
  );
}
