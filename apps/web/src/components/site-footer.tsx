import Link from "next/link";
import { footerNav, site } from "@/lib/site";
import { LanternMark } from "./lantern-mark";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Link href="/" className="flex items-center gap-2">
            <LanternMark className="h-7 w-7" />
            <span className="title-2">{site.name}</span>
          </Link>
          <p className="mt-4 body-6 text-muted">
            A quiet place to remember the dogs, cats and companions who shaped our lives. Built with care by {site.company}.
          </p>
          <p className="mt-4 body-6 text-muted">
            <a className="underline underline-offset-4 hover:text-ink" href={`mailto:${site.email}`}>
              {site.email}
            </a>
          </p>
        </div>
        {footerNav.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="caption-3 uppercase tracking-wider text-muted">{col.title}</p>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="body-6 text-ink/80 transition-colors duration-300 hover:text-sage-deep">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-6 py-6 caption-5 text-muted">
          © {new Date().getFullYear()} {site.name}. Nothing you share here is ever sold or shown to advertisers.
        </p>
      </div>
    </footer>
  );
}
