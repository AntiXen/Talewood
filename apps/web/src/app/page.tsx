import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChatCircleText,
  DownloadSimple,
  FilmStrip,
  Flame,
  Flower,
  HandHeart,
  LockKey,
  NotePencil,
} from "@phosphor-icons/react/dist/ssr";
import { Faq } from "@/components/faq";
import { HomeHero } from "@/components/home-hero";
import { JsonLd } from "@/components/json-ld";
import { RisingLanterns, Stars } from "@/components/night-sky";
import { TaglineReveal } from "@/components/tagline-reveal";
import { Container, PlanCards } from "@/components/ui";
import { WaitlistForm } from "@/components/waitlist-form";
import { homeFaq } from "@/content/home-faq";
import { guides } from "@/content/guides";
import { faqLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Online pet memorial with a garden, film and storybook",
  description:
    "Create a free online memorial for your dog or cat. A garden friends can visit and leave flowers in, a short film and a picture book made from your own words.",
  path: "/",
});

const examples = [
  { slug: "maple-example", name: "Maple", line: "Golden retriever · 2012 to 2025", photo: "/demo/maple-1.webp" },
  { slug: "pumpkin-example", name: "Pumpkin", line: "Ginger tabby · 2014 to 2026", photo: "/demo/pumpkin-1.webp" },
  { slug: "bramble-example", name: "Bramble", line: "Golden mix · 2010 to 2026", photo: "/demo/bramble-1.webp" },
];

const visits = [
  { icon: Flower, title: "Plant a flower", text: "It goes in as a bud and opens over the next seven days." },
  { icon: Flame, title: "Leave a light on", text: "Candles and porchlights glow softly when evening comes." },
  { icon: ChatCircleText, title: "Write a few words", text: "The family reads every message, with the name of who left it." },
];

const growth = [
  { src: "/home/g-flower-rose-0.webp", day: "Day 0" },
  { src: "/home/g-flower-rose-1.webp", day: "Day 1" },
  { src: "/home/g-flower-rose-2.webp", day: "Day 3" },
  { src: "/home/g-flower-rose-3.webp", day: "Day 7" },
];

const shelf = [
  { src: "/home/g-candle.webp", label: "A candle" },
  { src: "/home/g-porchlight.webp", label: "A porchlight" },
  { src: "/home/g-flower-sunflower-3.webp", label: "A sunflower" },
  { src: "/home/g-ball.webp", label: "A tennis ball" },
  { src: "/home/g-pawstone.webp", label: "A paw stone" },
  { src: "/home/g-wreath.webp", label: "A wreath" },
  { src: "/home/g-chime.webp", label: "A wind chime" },
  { src: "/home/g-bench.webp", label: "A bench" },
];

const steps = [
  { title: "Tell us about them", text: "Their name, their dates and one photo. That alone makes a free memorial page." },
  { title: "Share a few memories", text: "How you found each other, a perfect day, what made them them. Short answers are enough." },
  { title: "Open the garden", text: "Send the link to the people who knew them. Add the film and the book whenever you like." },
];

const promises = [
  { icon: NotePencil, title: "Your words, nothing invented", text: "Every line in the film and the book comes from what you told us." },
  { icon: LockKey, title: "Private until you choose", text: "Nothing is public until you say so. Private pages stay out of search." },
  { icon: HandHeart, title: "No pressure in the first week", text: "No countdowns and no sales emails while you are grieving." },
  { icon: DownloadSimple, title: "Yours to keep", text: "Download every photo, word and message in one click, at any time." },
];

function Heading({ eyebrow, title, lead, center = false, dark = false }: { eyebrow: string; title: string; lead?: string; center?: boolean; dark?: boolean }) {
  return (
    <div data-rv className={`max-w-[680px] ${center ? "mx-auto text-center" : ""}`}>
      <p className={`caption-3 uppercase tracking-[0.2em] ${dark ? "text-glow" : "text-sage-deep"}`}>{eyebrow}</p>
      <h2 className={`mt-4 text-balance display-5 md:display-4 ${dark ? "moon-ink" : "text-ink"}`}>{title}</h2>
      {lead ? <p className={`mt-5 text-pretty body-3 md:title-2 ${dark ? "text-paper/70" : "text-muted"}`}>{lead}</p> : null}
    </div>
  );
}

function ArrowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-1.5 button-md text-ink underline decoration-sage/40 decoration-2 underline-offset-[6px] transition-colors hover:decoration-sage">
      {children}
      <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 ease-[var(--ease-soft)] group-hover:translate-x-1" />
    </Link>
  );
}

export default function HomePage() {
  return (
    <>
      <JsonLd data={faqLd(homeFaq)} />

      <HomeHero />

      {/* The garden: the thing people come back to */}
      <section className="py-24 md:py-32" aria-labelledby="garden-title">
        <Container>
          <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
            <div data-rv className="max-w-[680px]">
              <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">The memorial garden</p>
              <h2 id="garden-title" className="mt-4 text-balance display-5 text-ink md:display-4">
                A quiet place friends can visit
              </h2>
              <p className="mt-5 text-pretty body-3 text-muted md:title-2">
                Every memorial opens onto its own garden under an old oak. Send the link, and the people who loved them can stop by and leave something.
              </p>
            </div>
            <div data-rv className="hidden lg:block">
              <ArrowLink href="/m/maple-example">Walk through Maple&apos;s garden</ArrowLink>
            </div>
          </div>

          <figure data-rv className="relative mt-12 md:mt-16">
            <Link
              href="/m/maple-example"
              className="group block overflow-hidden rounded-[2rem] border border-line bg-surface p-2 shadow-[0_40px_100px_rgba(58,34,69,0.14)] transition-transform duration-500 ease-[var(--ease-soft)] hover:-translate-y-1"
              aria-label="Open the example garden for Maple"
            >
              <div className="relative overflow-hidden rounded-[1.5rem]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/home/garden-day-1600.webp"
                  srcSet="/home/garden-day-800.webp 800w, /home/garden-day-1600.webp 1600w"
                  sizes="(min-width: 1280px) 1200px, 100vw"
                  width={1600}
                  height={1000}
                  loading="lazy"
                  decoding="async"
                  alt="Maple's memorial garden by day: an oak tree, a headstone with her name, roses, sunflowers and daisies left by friends."
                  className="aspect-[16/10] w-full bg-[#cfe0c4] object-cover"
                />
                <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-cream/90 px-3.5 py-2 caption-1 text-ink shadow-[0_8px_20px_rgba(58,34,69,0.15)] backdrop-blur transition-transform duration-300 group-hover:translate-x-0.5">
                  Open this garden <ArrowUpRight aria-hidden className="h-4 w-4" />
                </span>
              </div>
            </Link>
            <figcaption className="mt-3 text-center caption-5 text-muted">An example garden. Maple is not a real pet.</figcaption>
          </figure>

          <ul className="mt-14 grid gap-8 sm:grid-cols-3">
            {visits.map((v) => (
              <li key={v.title} data-rv className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-soft text-sage-deep">
                  <v.icon aria-hidden weight="fill" className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="title-2 text-ink">{v.title}</h3>
                  <p className="mt-1 body-6 text-muted">{v.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-10 lg:hidden">
            <ArrowLink href="/m/maple-example">Walk through Maple&apos;s garden</ArrowLink>
          </div>
        </Container>
      </section>

      {/* It changes over time */}
      <section className="pb-24 md:pb-32" aria-labelledby="living-title">
        <Container>
          <Heading eyebrow="A living garden" title="It changes, like a real one" lead="Flowers take a week to open. Lights come on at dusk. The seasons turn with yours." />
          <div className="mt-12 grid gap-5 lg:grid-cols-5">
            <div data-rv className="flex flex-col justify-between rounded-[2rem] border border-line bg-surface p-7 lg:col-span-2">
              <div>
                <h3 id="living-title" className="title-1 text-ink">A rose, planted on Monday</h3>
                <p className="mt-2 body-6 text-muted">Every flower starts as a bud, so coming back to the garden always shows something new.</p>
              </div>
              <ol className="mt-8 grid grid-cols-4 items-end gap-2 border-b-[6px] border-[#b9a37a]/40 pb-1">
                {growth.map((g) => (
                  <li key={g.day} className="flex flex-col items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.src} alt="" loading="lazy" decoding="async" className="h-auto max-h-36 w-full object-contain object-bottom" />
                  </li>
                ))}
              </ol>
              <ol className="mt-2 grid grid-cols-4 text-center caption-4 text-muted" aria-label="Growth over seven days">
                {growth.map((g) => (
                  <li key={g.day}>{g.day}</li>
                ))}
              </ol>
            </div>
            <figure data-rv className="relative overflow-hidden rounded-[2rem] bg-night lg:col-span-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/home/garden-night-1600.webp"
                srcSet="/home/garden-night-800.webp 800w, /home/garden-night-1600.webp 1600w"
                sizes="(min-width: 1024px) 720px, 100vw"
                width={1600}
                height={1000}
                loading="lazy"
                decoding="async"
                alt="The same garden at night on Maple's birthday, with string lights across the oak and fireflies over the grass."
                className="aspect-[16/10] h-full w-full object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/90 via-night/50 to-transparent p-6 pt-16 md:p-8 md:pt-20">
                <p className="title-1 text-moon">On their birthday, the oak lights up</p>
                <p className="mt-1 body-6 text-paper/75">On the anniversary, a ring of candles. Visitors see it in their own time zone.</p>
              </figcaption>
            </figure>
          </div>
        </Container>
      </section>

      {/* Keepsakes */}
      <section className="rounded-t-[2.5rem] bg-sage-soft/60 py-24 md:py-32" aria-labelledby="keepsakes-title">
        <Container>
          <div data-rv className="max-w-[680px]">
            <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">Keepsakes</p>
            <h2 id="keepsakes-title" className="mt-4 text-balance display-5 text-ink md:display-4">
              Made from your own words
            </h2>
            <p className="mt-5 text-pretty body-3 text-muted md:title-2">Answer a few gentle questions once. We turn your answers and photos into two things you can keep.</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            <article data-rv className="group flex flex-col overflow-hidden rounded-[2rem] border border-line bg-surface">
              <div className="relative bg-[#f3e6d6] p-6 pb-0 md:p-8 md:pb-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/home/story-1200.webp"
                  width={1200}
                  height={712}
                  loading="lazy"
                  decoding="async"
                  alt="An open page of Maple's picture book: an illustration of her running across a meadow, and the line This is how Maple came home."
                  className="w-full rounded-t-xl shadow-[0_-10px_40px_rgba(58,34,69,0.12)] transition-transform duration-500 ease-[var(--ease-soft)] group-hover:-translate-y-1"
                />
              </div>
              <div className="flex flex-1 flex-col p-7 md:p-8">
                <p className="inline-flex items-center gap-2 caption-3 uppercase tracking-[0.15em] text-sage-deep">
                  <BookOpen aria-hidden weight="fill" className="h-4 w-4" /> Picture book
                </p>
                <h3 className="mt-3 heading-5 text-ink">A storybook to read with the children</h3>
                <p className="mt-2 body-6 text-muted">Eleven pages that turn like a real book. Read it on screen or print it at home.</p>
                <div className="mt-auto pt-6">
                  <ArrowLink href="/m/maple-example/story">Read Maple&apos;s book</ArrowLink>
                </div>
              </div>
            </article>
            <article data-rv className="group flex flex-col overflow-hidden rounded-[2rem] border border-line bg-surface">
              <div className="relative bg-night p-6 pb-0 md:p-8 md:pb-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/home/film-frame.webp"
                  width={848}
                  height={486}
                  loading="lazy"
                  decoding="async"
                  alt="A frame from Maple's memorial film: a golden retriever running through a green meadow, with a play button."
                  className="aspect-[16/9.2] w-full rounded-t-xl object-cover transition-transform duration-500 ease-[var(--ease-soft)] group-hover:-translate-y-1"
                />
              </div>
              <div className="flex flex-1 flex-col p-7 md:p-8">
                <p className="inline-flex items-center gap-2 caption-3 uppercase tracking-[0.15em] text-sage-deep">
                  <FilmStrip aria-hidden weight="fill" className="h-4 w-4" /> Memorial film
                </p>
                <h3 className="mt-3 heading-5 text-ink">A short film of their life</h3>
                <p className="mt-2 body-6 text-muted">Your photos and your words, slowly, ending in their garden. Ready to play at a gathering.</p>
                <div className="mt-auto pt-6">
                  <ArrowLink href="/m/maple-example#keepsakes">Watch Maple&apos;s film</ArrowLink>
                </div>
              </div>
            </article>
          </div>
        </Container>
      </section>

      {/* How it works */}
      <section className="bg-sage-soft/60 pb-24 md:pb-32" aria-labelledby="how-title">
        <Container>
          <div className="rounded-[2rem] bg-surface p-8 md:p-12">
            <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
              <div data-rv>
                <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">How it works</p>
                <h2 id="how-title" className="mt-4 text-balance display-5 text-ink">
                  Three small steps, at your own pace
                </h2>
                <p className="mt-4 body-6 text-muted">There is no deadline. Start with a name today and come back to the rest when you feel ready.</p>
                <Link
                  href="/create"
                  className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 button-md text-cream transition-[transform,background-color] duration-300 ease-[var(--ease-soft)] hover:-translate-y-px hover:bg-ink-deep active:scale-[0.98]"
                >
                  Begin with a name <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </div>
              <ol className="grid gap-6 sm:grid-cols-3 sm:gap-5">
                {steps.map((s, i) => (
                  <li key={s.title} data-rv className="relative">
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-ink font-[family-name:var(--font-display)] text-xl text-cream">{i + 1}</span>
                    {i < steps.length - 1 ? <span aria-hidden className="absolute left-14 right-0 top-[22px] hidden h-px bg-line sm:block" /> : null}
                    <h3 className="mt-5 title-1 text-ink">{s.title}</h3>
                    <p className="mt-2 body-6 text-muted">{s.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
      </section>

      {/* What friends can leave */}
      <section className="py-24 md:py-32" aria-labelledby="gifts-title">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:items-center">
            <div data-rv>
              <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">For friends and family</p>
              <h2 id="gifts-title" className="mt-4 text-balance display-5 text-ink md:display-4">
                Something to leave, when words are hard
              </h2>
              <p className="mt-5 text-pretty body-3 text-muted md:title-2">
                Visitors choose a small gift and the spot where it goes. Most gifts are free. A few special ones help keep the gardens open, and a tenth of what they
                raise goes to animal rescues.
              </p>
              <div className="mt-8">
                <ArrowLink href="/pet-sympathy-gift">Give a whole memorial as a gift</ArrowLink>
              </div>
            </div>
            <ul data-rv className="grid grid-cols-4 gap-3 rounded-[2rem] border border-line bg-surface p-4 sm:gap-4 sm:p-6">
              {shelf.map((g) => (
                <li key={g.label} className="flex flex-col items-center rounded-2xl bg-paper px-2 pb-3 pt-4 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.src} alt="" loading="lazy" decoding="async" className="h-16 w-full object-contain sm:h-20" />
                  <span className="mt-2 caption-4 text-ink">{g.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <TaglineReveal lines={["The love does not stop when they do.", "It only needs a place to go."]} />

      {/* Example memorials */}
      <section className="py-24 md:py-32" aria-labelledby="examples-title">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div data-rv className="max-w-[680px]">
              <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">See one for yourself</p>
              <h2 id="examples-title" className="mt-4 text-balance display-5 text-ink md:display-4">
                Visit an example garden
              </h2>
              <p className="mt-5 body-3 text-muted">These three are examples we made, so you can look around before you begin.</p>
            </div>
          </div>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {examples.map((e) => (
              <li key={e.slug} data-rv>
                <Link href={`/m/${e.slug}`} className="group block overflow-hidden rounded-[2rem] border border-line bg-surface transition-shadow duration-500 hover:shadow-[0_30px_70px_rgba(58,34,69,0.12)]">
                  <div className="overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={e.photo}
                      width={1200}
                      height={900}
                      loading="lazy"
                      decoding="async"
                      alt={`An illustration of ${e.name}`}
                      className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-[var(--ease-soft)] group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 p-6">
                    <div>
                      <h3 className="font-[family-name:var(--font-display)] text-2xl font-medium text-ink">{e.name}</h3>
                      <p className="caption-2 text-muted">{e.line}</p>
                    </div>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink transition-colors duration-300 group-hover:bg-ink group-hover:text-cream">
                      <ArrowUpRight aria-hidden className="h-4 w-4" />
                      <span className="sr-only">Visit {e.name}&apos;s garden</span>
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Promises */}
      <section className="pb-24 md:pb-32" aria-labelledby="promise-title">
        <Container>
          <div className="rounded-[2rem] border border-line bg-surface p-8 md:p-12">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div data-rv className="max-w-[560px]">
                <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">Made for the hardest week</p>
                <h2 id="promise-title" className="mt-4 text-balance display-5 text-ink">
                  A few promises about how this place behaves
                </h2>
              </div>
              <ArrowLink href="/our-promise">Read our promise</ArrowLink>
            </div>
            <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {promises.map((p) => (
                <li key={p.title} data-rv>
                  <p.icon aria-hidden className="h-7 w-7 text-sage-deep" />
                  <h3 className="mt-4 title-2 text-ink">{p.title}</h3>
                  <p className="mt-1.5 body-6 text-muted">{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* Pricing */}
      <section className="pb-24 md:pb-32" aria-labelledby="pricing-title">
        <Container>
          <Heading eyebrow="Pricing" title="Start free. Add keepsakes if you want them." lead="One payment, no subscription. A friend can also give any memorial as a gift." />
          <div data-rv className="mt-12">
            <PlanCards compact />
          </div>
          <div className="mt-8">
            <ArrowLink href="/pricing">Compare what each plan includes</ArrowLink>
          </div>
        </Container>
      </section>

      {/* Questions and guides */}
      <section className="pb-24 md:pb-32" aria-labelledby="faq-title">
        <Container className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div data-rv>
            <p className="caption-3 uppercase tracking-[0.2em] text-sage-deep">Questions</p>
            <h2 id="faq-title" className="mt-4 text-balance display-5 text-ink">
              What people ask before they begin
            </h2>
            <p className="mt-4 body-6 text-muted">
              More on the{" "}
              <Link href="/faq" className="text-ink underline underline-offset-4">
                questions page
              </Link>
              .
            </p>
            <h3 className="mt-10 caption-3 uppercase tracking-[0.2em] text-muted">Guides for the days after</h3>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {guides.map((g) => (
                <li key={g.slug}>
                  <Link href={`/guides/${g.slug}`} className="group flex items-center justify-between gap-4 py-4">
                    <span>
                      <span className="block title-3 text-ink">{g.title}</span>
                      <span className="caption-5 text-muted">{g.readMinutes} minute read</span>
                    </span>
                    <ArrowUpRight aria-hidden className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div data-rv>
            <Faq items={homeFaq} />
          </div>
        </Container>
      </section>

      {/* Final invitation */}
      <section id="waitlist" className="scroll-mt-28 px-4 pb-16" aria-labelledby="begin-title">
        <div data-dark className="grain relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-night px-6 py-20 md:px-16 md:py-24">
          <div className="absolute inset-0 -z-10" aria-hidden="true">
            <Stars count={40} seed={9} />
            <div className="absolute -bottom-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(242,196,109,0.22),transparent_60%)]" />
          </div>
          <RisingLanterns count={5} seed={17} />
          <div className="relative mx-auto max-w-[680px] text-center">
            <h2 id="begin-title" className="text-balance display-5 moon-ink md:display-3">
              Begin with their name
            </h2>
            <p className="mx-auto mt-5 max-w-[520px] text-pretty body-3 text-paper/75 md:title-2">
              A memorial page takes about two minutes and is free. The first ten families receive the Complete memorial free as well.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/create"
                className="inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-glow px-6 button-md text-ink shadow-[0_0_30px_rgba(246,194,122,0.35)] transition-transform duration-300 ease-[var(--ease-soft)] hover:-translate-y-px active:scale-[0.98] sm:w-auto"
              >
                Create a free memorial <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              <Link
                href="/m/maple-example"
                className="inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full border border-white/20 px-6 button-md text-paper transition-colors duration-300 hover:bg-white/10 sm:w-auto"
              >
                Visit an example garden
              </Link>
            </div>
            <div className="mx-auto mt-12 max-w-md border-t border-white/10 pt-8 text-left">
              <p className="mb-3 text-center caption-2 text-paper/70">Not ready today? Leave your email and we will hold your place.</p>
              <div className="rounded-2xl border border-white/10 bg-night-2/90 p-4">
                <WaitlistForm dark cta="Hold my place" note="One gentle email, in a few weeks. Nothing else unless you ask." />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
