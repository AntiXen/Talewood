import Link from "next/link";
import { ArrowRight, Check } from "@phosphor-icons/react/dist/ssr";
import { plans, renewal } from "@/lib/site";
import { breadcrumbLd } from "@/lib/seo";
import { JsonLd } from "./json-ld";
import { Magnetic, SpotlightCard } from "./fx";
import { RisingLanterns, Stars } from "./night-sky";
import { WaitlistForm } from "./waitlist-form";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-6xl px-6 ${className}`}>{children}</div>;
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 caption-3 uppercase tracking-[0.2em] text-sage">
      <span className="h-px w-6 bg-current" aria-hidden="true" />
      {children}
    </p>
  );
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "quiet" }) {
  const cls =
    variant === "primary"
      ? "btn-primary bg-ink text-paper shadow-[0_10px_30px_rgba(28,27,24,0.18)]"
      : "btn-quiet border border-line bg-surface text-ink hover:bg-sage-soft";
  return (
    <Magnetic strength={0.18}>
      <Link
        href={href}
        className={`group inline-flex items-center gap-2 rounded-full px-5 py-3 button-md transition-all duration-300 ease-[var(--ease-soft)] active:scale-[0.98] ${cls}`}
      >
        {children}
        <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 ease-[var(--ease-soft)] group-hover:translate-x-1" />
      </Link>
    </Magnetic>
  );
}

export function Breadcrumbs({ items, dark = false }: { items: { name: string; path: string }[]; dark?: boolean }) {
  const all = [{ name: "Home", path: "/" }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className={`caption-2 ${dark ? "text-paper/55 [&_a:hover]:text-paper [&_[aria-current]]:text-paper" : "text-muted"}`}>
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
    <section className="relative isolate overflow-hidden rounded-b-[2.5rem] bg-[#f4a978] pb-40 pt-32 text-ink md:pb-56 md:pt-40">
      {/* the same painted sunset as the home page, held still */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero/sky.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[70%_60%]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero/mountains.webp" alt="" className="absolute inset-x-0 bottom-[-6%] h-[70%] w-full object-cover object-bottom" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero/hills.webp" alt="" className="absolute inset-x-0 bottom-[-18%] h-[62%] w-full object-cover object-bottom" />
        <div className="absolute inset-0" style={{ background: "radial-gradient(70% 60% at 25% 30%, rgba(255,240,220,0.55), transparent 70%)" }} />
      </div>
      <Container className="relative z-10">
        {crumbs ? <Breadcrumbs items={crumbs} /> : null}
        <div className="mt-10 max-w-[760px]">
          {eyebrow ? <p className="caption-3 uppercase tracking-[0.2em] text-ink-soft">{eyebrow}</p> : null}
          <h1 className="mt-4 display-4 text-ink md:display-2">{title}</h1>
          <p className="mt-6 max-w-[640px] title-2 text-ink-soft" style={{ textShadow: "0 1px 14px rgba(255,236,214,0.85)" }}>
            {lead}
          </p>
        </div>
        {children ? <div className="mt-10">{children}</div> : null}
      </Container>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string }) {
  return (
    <div className="max-w-[720px]">
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2 className="mt-4 display-5 text-ink md:display-4">{title}</h2>
      {lead ? <p className="mt-5 body-3 text-muted md:title-2">{lead}</p> : null}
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
        <SpotlightCard
          as="article"
          key={p.id}
          className={`flex flex-col rounded-3xl border p-6 transition-shadow duration-500 ${
            p.highlight
              ? "border-white/10 bg-night text-paper shadow-[0_30px_80px_rgba(13,17,28,0.35)] [&_.text-ink]:text-paper [&_.text-muted]:text-paper/65 [&_svg.text-sage]:text-glow [&_.border-line]:border-white/10"
              : "border-line bg-surface hover:shadow-[0_24px_60px_rgba(28,27,24,0.08)]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="title-1 text-ink">{p.name}</h3>
            {p.highlight ? <span className="rounded-full bg-glow/15 px-2 py-1 caption-3 text-glow">Most chosen</span> : null}
          </div>
          <p className="mt-6 flex items-baseline gap-1">
            <span className="font-[family-name:var(--font-display)] text-6xl leading-none text-ink">{p.price === 0 ? "Free" : `$${p.price}`}</span>
            {p.price > 0 ? <span className="caption-2 text-muted">one time</span> : null}
          </p>
          <p className="mt-4 body-6 text-muted">{p.blurb}</p>
          {!compact ? (
            <div className="mt-6 border-t border-line pt-6">
              <CheckList items={p.includes} />
            </div>
          ) : null}
        </SpotlightCard>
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
      <div data-dark className="grain relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-night px-6 py-20 md:px-16 md:py-24">
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <Stars count={40} seed={9} />
          <div className="absolute -bottom-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(242,196,109,0.22),transparent_60%)]" />
        </div>
        <RisingLanterns count={5} seed={17} />
        <div className="relative grid items-center gap-12 md:grid-cols-2">
          <div>
            <h2 className="display-5 moon-ink md:display-3">{title}</h2>
            <p className="mt-5 body-3 text-paper/70 md:title-2">
              {lead ??
                "We open soon. The first ten families on the list receive the Complete memorial free, in exchange for honest feedback on how it felt to use."}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-night-2/90 p-5">
            <WaitlistForm dark />
          </div>
        </div>
      </div>
    </section>
  );
}
