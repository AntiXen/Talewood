import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { memoryQuestions, species } from "@/content/questions";
import { formatDate, mediaUrl } from "@/lib/client/api";
import { loadMemorialPage } from "@/lib/server/memorials";
import { parseLayout, seasonFor } from "@/content/gifts";
import { GardenSection } from "@/components/garden/garden-section";
import { Keepsakes } from "@/components/film/film-section";
import { filmLines } from "@/components/film/film-lines";
import { site } from "@/lib/site";
import { Gallery } from "./gallery";
import { Guestbook } from "./guestbook";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadMemorialPage(slug);
  if (!data) return { title: "Memorial not found", robots: { index: false } };
  const { memorial: m, media } = data;
  const hero = media.find((x) => x.id === m.hero_media_id) ?? media.find((x) => x.kind === "photo");
  const title = `In memory of ${m.pet_name}`;
  const description = m.answers.themness?.slice(0, 150) ?? `A memorial for ${m.pet_name}, made with love on ${site.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `${site.url}/m/${m.slug}` },
    robots: m.visibility === "public" && m.status === "published" ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { title, description, url: `${site.url}/m/${m.slug}`, images: hero ? [{ url: `${site.url}${mediaUrl(hero.storage_key)}` }] : undefined },
  };
}

export default async function MemorialPage({ params }: Props) {
  const { slug } = await params;
  const data = await loadMemorialPage(slug);
  if (!data) notFound();
  const { memorial: m, owner, media, guestbook, gifts } = data;
  const resting = !!m.garden_until && new Date(m.garden_until).getTime() < Date.now();
  const photos = media.filter((x) => x.kind === "photo");
  const sounds = media.filter((x) => x.kind !== "photo");
  const hero = photos.find((p) => p.id === m.hero_media_id) ?? photos[0];
  const kind = species.find((s) => s.id === m.species)?.label;
  const years = [m.birth_date, m.passed_date].map((d) => formatDate(d)).filter(Boolean);
  const answered = memoryQuestions.filter((q) => m.answers[q.id]);

  return (
    <article>
      {owner ? (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full border border-line bg-cream/95 py-2 pl-4 pr-2 shadow-[0_12px_30px_rgba(58,34,69,0.15)]">
            <span className="caption-1 text-muted">
              {m.status === "draft" ? "Draft, only you can see this" : m.visibility === "private" ? "Shared by link only" : "Public"}
            </span>
            <Link href={`/create/${m.id}`} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 button-sm text-cream">
              <PencilSimple aria-hidden className="h-4 w-4" />
              Edit
            </Link>
          </div>
        </div>
      ) : null}

      <GardenSection
        memorialId={m.id}
        petName={m.pet_name}
        centerpiece={m.garden_centerpiece ?? "mound"}
        layout={parseLayout(m.garden_layout)}
        species={m.species}
        season={seasonFor(m.hemisphere)}
        resting={resting}
        canGive={m.status === "published"}
        owner={owner}
        initial={gifts}
        hero={{
          photo: hero ? mediaUrl(hero.storage_key) : null,
          line: [years.join(" to "), m.breed || kind].filter(Boolean).join(" · ") || null,
        }}
        messages={guestbook.filter((g) => !g.hidden && g.message).map(({ id, name, message, created_at }) => ({ id, name, message, created_at }))}
      />

      <Keepsakes
        storyHref={`/m/${m.slug}/story`}
        poster={hero ? mediaUrl(hero.storage_key) : null}
        film={
          photos.length
            ? {
                name: m.pet_name,
                years: years.length ? years.join(" to ") : null,
                season: seasonFor(m.hemisphere),
                photos: [...(hero ? [hero] : []), ...photos.filter((p) => p !== hero)].slice(0, 10).map((p) => mediaUrl(p.storage_key)),
                lines: filmLines(m.answers, 10),
              }
            : null
        }
      />

      {/* memories */}
      {answered.length ? (
        <section aria-label="Memories" className="mx-auto max-w-2xl space-y-14 px-6 py-16">
          {answered.map((q) => (
            <div key={q.id}>
              <h2 className="display-5 text-ink">{q.heading}</h2>
              <div className="mt-4 space-y-4 title-2 font-normal leading-8 text-ink-soft">
                {m.answers[q.id]!.split(/\n{2,}/).map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}


      {photos.length > (hero ? 1 : 0) ? (
        <section aria-labelledby="photos-title" className="mx-auto max-w-5xl px-6 py-12">
          <h2 id="photos-title" className="display-5 text-ink">
            Photos
          </h2>
          <Gallery photos={photos.map((p) => ({ id: p.id, src: mediaUrl(p.storage_key), w: p.width, h: p.height }))} name={m.pet_name} />
        </section>
      ) : null}

      {sounds.length ? (
        <section aria-labelledby="sounds-title" className="mx-auto max-w-2xl px-6 py-12">
          <h2 id="sounds-title" className="display-5 text-ink">
            Voices
          </h2>
          <ul className="mt-6 space-y-3">
            {sounds.map((s) => (
              <li key={s.id} className="rounded-2xl border border-line bg-surface p-4">
                <p className="caption-1 text-muted">{s.kind === "voice" ? "A message from their family" : `${m.pet_name}'s voice`}</p>
                <audio controls preload="none" src={mediaUrl(s.storage_key)} className="mt-2 w-full" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Guestbook
        memorialId={m.id}
        name={m.pet_name}
        canSign={m.status === "published"}
        owner={owner}
        initial={guestbook.map((g) => ({ ...g, hidden: !!g.hidden, audio: g.audio_key ? mediaUrl(g.audio_key) : null }))}
      />

      <section className="mx-auto max-w-2xl px-6 pb-24 pt-8 text-center">
        <p className="body-6 text-muted">
          Made with love on {site.name}.{" "}
          <Link href="/create" className="text-ink underline underline-offset-4">
            Create a memorial for your own companion
          </Link>
        </p>
      </section>
    </article>
  );
}
