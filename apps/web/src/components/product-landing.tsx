import Link from "next/link";
import { Faq, type FaqItem } from "./faq";
import { JsonLd } from "./json-ld";
import { Reveal } from "./reveal";
import { CheckList, Container, LinkButton, PageHero, SectionHeading, WaitlistBand } from "./ui";
import { faqLd, productLd } from "@/lib/seo";

export type ProductLandingProps = {
  path: string;
  crumb: string;
  eyebrow: string;
  title: React.ReactNode;
  lead: string;
  visual: React.ReactNode;
  schemaName: string;
  schemaDescription: string;
  planIds: string[];
  story: { title: string; paragraphs: string[] };
  includes: { title: string; items: string[] };
  steps: { title: string; text: string }[];
  faq: FaqItem[];
  related: { href: string; label: string; text: string };
  tagline?: string;
};

export function ProductLanding(p: ProductLandingProps) {
  return (
    <>
      <JsonLd data={[productLd({ name: p.schemaName, description: p.schemaDescription, path: p.path, planIds: p.planIds }), faqLd(p.faq)]} />
      <PageHero crumbs={[{ name: p.crumb, path: p.path }]} eyebrow={p.eyebrow} title={p.title} lead={p.lead}>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="#waitlist">Save my place</LinkButton>
          <LinkButton href="/pricing" variant="quiet">
            See pricing
          </LinkButton>
        </div>
      </PageHero>

      <section className="py-16">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>{p.visual}</Reveal>
          <div className="max-w-[560px]">
            <h2 className="display-5 text-ink md:display-4">{p.story.title}</h2>
            {p.story.paragraphs.map((t, i) => (
              <p key={i} className="mt-4 body-3 text-muted">
                {t}
              </p>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface p-8">
            <h2 className="heading-5 text-ink">{p.includes.title}</h2>
            <div className="mt-6">
              <CheckList items={p.includes.items} />
            </div>
          </div>
          <div>
            <h2 className="heading-5 text-ink">How it comes together</h2>
            <ol className="mt-6 space-y-6">
              {p.steps.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lantern-soft title-4 text-ink">{i + 1}</span>
                  <div>
                    <h3 className="title-2 text-ink">{s.title}</h3>
                    <p className="mt-1 body-3 text-muted">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      {p.tagline ? (
        <section className="py-16">
          <Container>
            <p className="mx-auto max-w-[680px] text-center heading-5 md:heading-4 text-ink">{p.tagline}</p>
          </Container>
        </section>
      ) : null}

      <section className="py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <SectionHeading eyebrow="Questions" title="What people usually ask" />
          <div>
            <Faq items={p.faq} />
            <div className="mt-8 rounded-2xl bg-sage-soft p-6">
              <p className="body-4 text-ink">{p.related.text}</p>
              <Link href={p.related.href} className="mt-2 inline-block body-4 text-sage-deep underline underline-offset-4 hover:text-ink">
                {p.related.label}
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <WaitlistBand />
    </>
  );
}
