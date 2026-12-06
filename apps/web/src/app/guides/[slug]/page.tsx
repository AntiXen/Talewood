import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { Container, PageHero } from "@/components/ui";
import { getGuide, guides } from "@/content/guides";
import { articleLd, pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) return {};
  return pageMetadata({ title: g.seoTitle, description: g.description, path: `/guides/${g.slug}`, type: "article", publishedTime: g.published });
}

const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) notFound();
  const others = guides.filter((x) => x.slug !== g.slug);

  return (
    <article>
      <JsonLd data={articleLd({ title: g.title, description: g.description, path: `/guides/${g.slug}`, published: g.published, updated: g.updated })} />
      <PageHero
        crumbs={[{ name: "Guides", path: "/guides" }, { name: g.title, path: `/guides/${g.slug}` }]}
        eyebrow="Guide"
        title={g.title}
        lead={
          <>
            By the Talewood team · Updated <time dateTime={g.updated}>{fmt(g.updated)}</time> · {g.readMinutes} minute read
          </>
        }
      />
      <Container className="pt-16">
        <div className="mt-10 max-w-[680px]">
          <p className="rounded-3xl border border-line bg-surface p-8 font-[family-name:var(--font-display)] text-2xl leading-snug text-ink shadow-[0_20px_50px_rgba(28,27,24,0.06)]">{g.answer}</p>
          <div className="prose-lf mt-10">
            <g.Body />
          </div>
          <aside className="mt-16 rounded-2xl bg-sage-soft p-6">
            <p className="body-4 text-ink">If you are struggling</p>
            <p className="mt-2 body-6 text-muted">
              Grief for a pet is real grief. If it feels too heavy to carry alone, talking to a counselor, a pet loss support line or your doctor can help.
            </p>
          </aside>
        </div>
        {others.length ? (
          <nav aria-label="More guides" className="mt-20 max-w-[680px] border-t border-line pt-10">
            <p className="caption-3 uppercase tracking-wider text-muted">Keep reading</p>
            <ul className="mt-4 space-y-3">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/guides/${o.slug}`} className="title-2 text-sage-deep underline underline-offset-4 hover:text-ink">
                    {o.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </Container>
    </article>
  );
}
