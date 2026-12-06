import Link from "next/link";
import { ArrowRight, Check } from "@phosphor-icons/react/dist/ssr";
import { plans, renewal } from "@/lib/site";
import { breadcrumbLd } from "@/lib/seo";
import { JsonLd } from "./json-ld";
import { WaitlistForm } from "./waitlist-form";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-6xl px-6 ${className}`}>{children}</div>;
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="caption-3 uppercase tracking-[0.14em] text-sage">{children}</p>;
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "quiet" }) {
  const cls =
    variant === "primary"
      ? "bg-ink text-paper hover:-translate-y-px"
      : "border border-line bg-surface text-ink hover:bg-sage-soft";
  return (
    <Link href={href} className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 button-md transition-all duration-300 ease-[var(--ease-soft)] active:scale-[0.98] ${cls}`}>
      {children}
      <ArrowRight aria-hidden className="h-4 w-4" />
    </Link>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  const all = [{ name: "Home", path: "/" }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className="caption-2 text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          {all.map((it, i) => (
            <li key={it.path} className="flex items-center gap-2">
              {i < all.length - 1 ? (
                <>
                  <Link href={it.path} className="hover:text-ink">
                    {it.name}
                  </Link>
                  <span aria-hidden>/</span>
                </>
              ) : (
                <span aria-current="page" className="text-ink">
                  {it.name}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbLd(all)} />
    </>
  );
}

export function PageHero({
  crumbs,
  eyebrow,
  title,
  lead,
  children,
}: {
  crumbs?: { name: string; path: string }[];
  eyebrow?: string;
  title: React.ReactNode;
  lead: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="pt-12 md:pt-20">
      <Container>
        {crumbs ? <Breadcrumbs items={crumbs} /> : null}
        <div className="mt-8 max-w-[680px]">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h1 className="mt-4 heading-3 md:heading-1 hero-ink">{title}</h1>
          <p className="mt-6 title-2 text-muted">{lead}</p>
        </div>
        {children ? <div className="mt-10">{children}</div> : null}
      </Container>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string }) {
  return (
    <div className="max-w-[680px]">
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2 className="mt-3 heading-4 md:heading-3 text-ink">{title}</h2>
      {lead ? <p className="mt-4 body-3 text-muted md:title-2">{lead}</p> : null}
    </div>
  );
}

export function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((t) => (
        <li key={t} className="flex gap-3 body-3 text-ink">
          <Check aria-hidden weight="bold" className="mt-1 h-4 w-4 shrink-0 text-sage" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function PlanCards({ compact = false }: { compact?: boolean }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {plans.map((p) => (
        <article
          key={p.id}
          className={`flex flex-col rounded-2xl border p-6 ${p.highlight ? "border-sage bg-surface shadow-[0_16px_40px_rgba(79,107,87,0.12)]" : "border-line bg-surface"}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="title-1 text-ink">{p.name}</h3>
            {p.highlight ? <span className="rounded-full bg-sage-soft px-2 py-1 caption-3 text-sage-deep">Most chosen</span> : null}
          </div>
          <p className="mt-4 flex items-baseline gap-1">
            <span className="heading-4 text-ink">{p.price === 0 ? "Free" : `$${p.price}`}</span>
            {p.price > 0 ? <span className="caption-2 text-muted">one time</span> : null}
          </p>
          <p className="mt-3 body-6 text-muted">{p.blurb}</p>
          {!compact ? (
            <div className="mt-6 border-t border-line pt-6">
              <CheckList items={p.includes} />
            </div>
          ) : null}
        </article>
      ))}
      <p className="caption-2 text-muted md:col-span-2 lg:col-span-4">
        Garden plans include five years of the living garden. After that you can renew for ${renewal.price} for another {renewal.years} years, or let the
        garden rest. Nothing is ever deleted either way.
      </p>
    </div>
  );
}

export function WaitlistBand({ title = "Be among the first families", lead }: { title?: string; lead?: string }) {
  return (
    <section id="waitlist" className="scroll-mt-28 px-4 py-16">
      <div className="mx-auto max-w-6xl rounded-3xl bg-dusk px-6 py-16 md:px-16">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <h2 className="heading-4 md:heading-3 text-paper">{title}</h2>
            <p className="mt-4 body-3 text-paper/75">
              {lead ??
                "We open soon. The first ten families on the list receive the Complete memorial free, in exchange for honest feedback on how it felt to use."}
            </p>
          </div>
          <WaitlistForm dark />
        </div>
      </div>
    </section>
  );
}
