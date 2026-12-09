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
import { gardenSrc } from "@/components/garden/asset";
import { buildStory } from "@/content/story";
import { site } from "@/lib/site";
import { Gallery } from "./gallery";
import { Guestbook } from "./guestbook";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadMemorialPage(slug);
  if (!data) return { title: "Memorial not found", robots: { index: false } };
  const { memorial: m, media } = data;
  const hero =
    media.find((x) => x.id === m.hero_media_id) ??
    media.find((x) => x.kind === "photo");
  const title = `In memory of ${m.pet_name}`;
  const description =
    m.answers.themness?.slice(0, 150) ??
    `A memorial for ${m.pet_name}, made with love on ${site.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `${site.url}/m/${m.slug}` },
    robots:
      m.visibility === "public" && m.status === "published" && !m.is_demo
        ? { index: true, follow: true }
        : { index: false, follow: false },
    openGraph: {
      title,
      description,
      url: `${site.url}/m/${m.slug}`,
      images: hero
        ? [{ url: `${site.url}${mediaUrl(hero.storage_key)}` }]
        : undefined,
    },
  };
}

export default async function MemorialPage({ params }: Props) {
  const { slug } = await params;
  const data = await loadMemorialPage(slug);
  if (!data) notFound();
  const { memorial: m, owner, media, guestbook, gifts } = data;
  const resting =
    !!m.garden_until && new Date(m.garden_until).getTime() < Date.now();
  const photos = media.filter((x) => x.kind === "photo");
  const sounds = media.filter((x) => x.kind !== "photo");
  const hero = photos.find((p) => p.id === m.hero_media_id) ?? photos[0];
  const kind = species.find((s) => s.id === m.species)?.label;
  const years = [m.birth_date, m.passed_date]
    .map((d) => formatDate(d))
    .filter(Boolean);
  const season = seasonFor(m.hemisphere);
  // the opening: the years, the breed and nicknames, and the line that says most about them
  const yearOf = (d: string | null) => (d ? new Date(d).getFullYear() : null);
  const lifeSpan = [yearOf(m.birth_date), yearOf(m.passed_date)]
    .filter(Boolean)
    .join(" to ");
  const facts = [m.breed || kind, m.answers.nicknames].filter(
    Boolean,
  ) as string[];
  const pull = m.answers.themness?.trim() || null;
  // themness, nicknames and the message have their own places; the rest are chapters
  const chapters = memoryQuestions.filter(
    (q) =>
      m.answers[q.id]?.trim() &&
      !["themness", "nicknames", "message"].includes(q.id),
  );
  const others = photos.filter((p) => p !== hero);
  const inline = others.slice(0, 2);
  const rest = chapters.length >= 2 ? others.slice(2) : others;
  const storyPages = buildStory({
    name: m.pet_name,
    species: m.species,
    answers: m.answers,
    photos: [],
    gardenSeason: season,
  }).length;

  return (
    <article>
      {owner ? (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full border border-line bg-cream/95 py-2 pl-4 pr-2 shadow-[0_12px_30px_rgba(58,34,69,0.15)]">
            <span className="caption-1 text-muted">
              {m.removed_at
                ? `Taken down by Talewood: ${m.removed_reason ?? "please contact us"}. Only you can see it.`
                : m.status === "draft"
                ? "Draft, only you can see this"
                : m.visibility === "private"
                  ? "Shared by link only"
                  : "Public"}
            </span>
            <Link
              href={`/create/${m.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 button-sm text-cream"
            >
              <PencilSimple aria-hidden className="h-4 w-4" />
              Edit
            </Link>
          </div>
        </div>
      ) : m.is_demo ? (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full border border-line bg-cream/95 py-2 pl-4 pr-2 shadow-[0_12px_30px_rgba(58,34,69,0.15)]">
            <span className="caption-1 text-muted">Example memorial. {m.pet_name} is not a real pet.</span>
            <Link href="/create" className="inline-flex items-center rounded-full bg-ink px-4 py-2 button-sm text-cream">
              Make one for yours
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
        birthDate={m.birth_date}
        passedDate={m.passed_date}
        season={season}
        resting={resting}
        canGive={m.status === "published"}
        owner={owner}
        initial={gifts}
        hero={{
          photo: hero ? mediaUrl(hero.storage_key) : null,
          line:
            [years.join(" to "), m.breed || kind].filter(Boolean).join(" · ") ||
            null,
        }}
        messages={guestbook
          .filter((g) => !g.hidden && g.message)
          .map(({ id, name, message, created_at }) => ({
            id,
            name,
            message,
            created_at,
          }))}
      />

      {/* the garden melts into the page instead of ending on a hard edge */}
      <div
        aria-hidden
        className="pointer-events-none relative z-10 -mt-20 h-20 bg-gradient-to-b from-transparent to-paper"
      />

      {/* a life at a glance */}
      <section
        aria-labelledby="life-title"
        className="mx-auto grid max-w-[70rem] items-center gap-12 px-5 pb-20 pt-10 md:grid-cols-[5fr_7fr] md:gap-16 md:px-8 md:pb-28"
      >
        <figure className="relative mx-auto w-full max-w-[22rem] -rotate-3 rounded-md bg-white p-3.5 pb-14 shadow-[0_30px_60px_rgba(58,34,69,0.16),0_2px_0_rgba(58,34,69,0.04)] md:max-w-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              hero ? mediaUrl(hero.storage_key) : gardenSrc(`tree-${season}`)
            }
            alt={hero ? `${m.pet_name}` : ""}
            className={`aspect-square w-full rounded-sm ${hero ? "object-cover" : "bg-[#eaf0dc] object-contain p-6"}`}
          />
          <figcaption className="absolute inset-x-0 bottom-4 text-center font-[family-name:var(--font-display)] text-xl text-ink-soft">
            {hero?.caption || m.pet_name}
          </figcaption>
        </figure>
        <div>
          <p className="caption-3 uppercase tracking-[0.22em] text-muted">
            {lifeSpan ? `A life · ${lifeSpan}` : "In loving memory"}
          </p>
          <h2
            id="life-title"
            className="mt-3 font-[family-name:var(--font-display)] text-6xl font-medium leading-[0.95] tracking-tight text-ink md:text-8xl"
          >
            {m.pet_name}
          </h2>
          {facts.length ? (
            <p className="mt-4 text-lg text-ink-soft">{facts.join(" · ")}</p>
          ) : null}
          {pull ? (
            <blockquote className="mt-9 max-w-xl border-l-[3px] border-sage pl-6">
              <p className="font-[family-name:var(--font-display)] text-2xl leading-snug text-ink md:text-3xl md:leading-[2.6rem]">
                {pull}
              </p>
              <footer className="mt-3 caption-2 text-muted">
                What made them them
              </footer>
            </blockquote>
          ) : null}
        </div>
      </section>

      {/* the family's memories, as chapters */}
      {chapters.length ? (
        <section
          aria-label="Memories"
          className="mx-auto max-w-[70rem] px-5 md:px-8"
        >
          <div className="border-t border-line">
            {chapters.map((q, n) => (
              <div key={q.id}>
                <article className="grid gap-3 border-b border-line py-10 md:grid-cols-[17.5rem_1fr] md:gap-16 md:py-14">
                  <header>
                    <p className="font-[family-name:var(--font-display)] text-4xl leading-none text-sage md:text-6xl">
                      {String(n + 1).padStart(2, "0")}
                    </p>
                    <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl leading-tight text-ink md:mt-3 md:text-[1.65rem]">
                      {q.heading}
                    </h3>
                  </header>
                  <div className="max-w-[60ch] space-y-4 text-lg leading-8 text-ink-soft md:text-[1.3rem] md:leading-[2.2rem]">
                    {m.answers[q.id]!.split(/\n{2,}/).map((para, i) => (
                      <p key={i} className="whitespace-pre-line">
                        {para}
                      </p>
                    ))}
                  </div>
                </article>
                {n === 1 && inline.length ? (
                  <figure
                    className={`grid gap-4 border-b border-line py-10 md:gap-5 md:py-12 ${inline.length > 1 ? "md:grid-cols-[1.4fr_1fr]" : ""}`}
                  >
                    {inline.map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={p.id}
                        src={mediaUrl(p.storage_key)}
                        alt={p.caption || `${m.pet_name}`}
                        loading="lazy"
                        className="h-64 w-full rounded-3xl object-cover md:h-[22.5rem]"
                      />
                    ))}
                  </figure>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* what the family wants to say, as a letter */}
      {m.answers.message ? (
        <section
          aria-label={`A letter to ${m.pet_name}`}
          className="mx-5 my-20 md:mx-auto md:my-28 md:max-w-3xl"
        >
          <div className="rounded-[1.75rem] bg-lantern-soft px-7 py-9 md:px-16 md:py-14">
            <p className="caption-3 uppercase tracking-[0.2em] text-muted">
              To {m.pet_name}
            </p>
            <div className="mt-4 space-y-4 font-[family-name:var(--font-display)] text-2xl leading-snug text-ink md:text-[2rem] md:leading-[2.9rem]">
              {m.answers.message.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>
            <p className="mt-6 font-[family-name:var(--font-display)] text-xl text-ink-soft">
              Your family
            </p>
          </div>
        </section>
      ) : (
        <div className="h-16 md:h-24" />
      )}

      <Keepsakes
        name={m.pet_name}
        season={season}
        storyHref={`/m/${m.slug}/story`}
        storyPages={storyPages}
        cover={hero ? mediaUrl(hero.storage_key) : null}
        film={
          photos.length
            ? {
                name: m.pet_name,
                years: years.length ? years.join(" to ") : null,
                season,
                photos: [
                  ...(hero ? [hero] : []),
                  ...photos.filter((p) => p !== hero),
                ]
                  .slice(0, 10)
                  .map((p) => mediaUrl(p.storage_key)),
                lines: filmLines(m.answers, 10),
              }
            : null
        }
      />

      {rest.length ? (
        <section
          aria-labelledby="photos-title"
          className="mx-auto max-w-[70rem] px-5 pt-20 md:px-8 md:pt-24"
        >
          <h2
            id="photos-title"
            className="font-[family-name:var(--font-display)] text-4xl font-medium text-ink md:text-5xl"
          >
            More photos
          </h2>
          <Gallery
            photos={rest.map((p) => ({
              id: p.id,
              src: mediaUrl(p.storage_key),
              w: p.width,
              h: p.height,
            }))}
            name={m.pet_name}
          />
        </section>
      ) : null}

      {sounds.length ? (
        <section
          aria-labelledby="sounds-title"
          className="mx-auto grid max-w-[70rem] gap-6 px-5 pt-20 md:grid-cols-[17.5rem_1fr] md:gap-16 md:px-8 md:pt-24"
        >
          <h2
            id="sounds-title"
            className="font-[family-name:var(--font-display)] text-4xl font-medium text-ink md:text-5xl"
          >
            Voices
          </h2>
          <ul className="space-y-3">
            {sounds.map((snd) => (
              <li
                key={snd.id}
                className="rounded-2xl border border-line bg-surface p-4"
              >
                <p className="caption-1 text-muted">
                  {snd.kind === "voice"
                    ? "A message from their family"
                    : `${m.pet_name}'s voice`}
                </p>
                <audio
                  controls
                  preload="none"
                  src={mediaUrl(snd.storage_key)}
                  className="mt-2 w-full"
                />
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
        initial={guestbook.map((g) => ({
          ...g,
          hidden: !!g.hidden,
          audio: g.audio_key ? mediaUrl(g.audio_key) : null,
        }))}
      />

      <section className="mx-auto max-w-2xl px-6 pb-24 pt-8 text-center">
        <p className="body-6 text-muted">
          Made with love on {site.name}.{" "}
          <Link
            href="/create"
            className="text-ink underline underline-offset-4"
          >
            Create a memorial for your own companion
          </Link>
        </p>
      </section>
    </article>
  );
}
