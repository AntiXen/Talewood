import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Container, PageHero, WaitlistBand } from "@/components/ui";
import { guides } from "@/content/guides";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Pet loss guides for grieving families",
  description: "Gentle, practical guides for anyone grieving a dog or cat: talking to children, memorial ideas, and what helps in the first weeks.",
  path: "/guides",
});

export default function GuidesPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Pet loss guides",
          url: `${site.url}/guides`,
          hasPart: guides.map((g) => ({ "@type": "Article", headline: g.title, url: `${site.url}/guides/${g.slug}` })),
        }}
      />
      <PageHero
        crumbs={[{ name: "Guides", path: "/guides" }]}
        eyebrow="Guides"
        title="Pet loss guides for the days after"
        lead="Written for people who are grieving a pet, and for the people who love them. Plain words, no rush."
      />
      <section className="py-16">
        <Container>
          <ul className="grid gap-6 md:grid-cols-2">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`} className="block h-full rounded-2xl border border-line bg-surface p-8 transition-transform duration-500 ease-[var(--ease-soft)] hover:-translate-y-1">
                  <p className="caption-4 text-muted">{g.readMinutes} minute read</p>
                  <h2 className="mt-3 heading-5 text-ink">{g.title}</h2>
                  <p className="mt-3 body-3 text-muted">{g.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <WaitlistBand />
    </>
  );
}
