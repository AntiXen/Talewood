import Link from "next/link";
import { BookOpen, FilmStrip, Flower, HandHeart, LockKey, NotePencil, Sparkle, Tree } from "@phosphor-icons/react/dist/ssr";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { Reveal } from "@/components/reveal";
import { TaglineReveal } from "@/components/tagline-reveal";
import { Container, Eyebrow, LinkButton, PlanCards, SectionHeading, WaitlistBand } from "@/components/ui";
import { BookMock, GardenScene, VideoMock } from "@/components/visuals";
import { WaitlistForm } from "@/components/waitlist-form";
import { homeFaq } from "@/content/home-faq";
import { guides } from "@/content/guides";
import { faqLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Online pet memorial with video, book and garden",
  description:
    "Create an online pet memorial from your own photos and words. A memorial video, a storybook for your family and a garden friends can visit. Start free.",
  path: "/",
});

const keepsakes = [
  {
    icon: FilmStrip,
    title: "A memorial video",
    text: "Two to three minutes of their life, set to their own photos and the story you tell. A short version too, for sharing with people who loved them.",
    href: "/pet-memorial-video",
    link: "About the memorial video",
  },
  {
    icon: BookOpen,
    title: "A storybook to hold",
    text: "An illustrated book of 8 to 12 pages, drawn to look like them and written from your memories. Read it on screen or print it at home for the children.",
    href: "/pet-loss-book-for-kids",
    link: "About the storybook",
  },
  {
    icon: Tree,
    title: "A garden that keeps growing",
    text: "A quiet place online where every flower a friend plants stays. It follows the seasons where you live and comes back each spring.",
    href: "/virtual-pet-memorial-garden",
    link: "About the memorial garden",
  },
];

const steps = [
  { n: "1", title: "Tell us about them", text: "Their name, their dates and one photo. That alone makes a free memorial page, in about two minutes." },
  { n: "2", title: "Share a few memories", text: "How you found each other, a perfect day together, what made them them. Short answers are enough." },
  { n: "3", title: "Receive your keepsakes", text: "Look over the video and the book, ask for changes, then share the garden with the people who knew them." },
];

const care = [
  { icon: NotePencil, title: "Your words, nothing invented", text: "Every line in the video and the book comes from what you told us." },
  { icon: LockKey, title: "Private until you choose", text: "Nothing is public until you approve it. Private pages are hidden from search." },
  { icon: HandHeart, title: "No pressure in the first week", text: "No countdowns, no sales emails in the first seven days. One gentle reminder at most." },
  { icon: Sparkle, title: "Yours to keep", text: "Download everything in one click, anytime. Name someone to look after it after you." },
];

export default function HomePage() {
  return (
    <>
      <JsonLd data={faqLd(homeFaq)} />

      {/* Hero */}
      <section className="pt-10 md:pt-16">
        <Container className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div className="max-w-[680px]">
            <Eyebrow>Opening soon for dogs, cats and every companion</Eyebrow>
            <h1 className="mt-5 heading-3 md:heading-1 hero-ink">
              An online pet memorial
              <br className="hidden md:block" /> where their story keeps growing
            </h1>
            <p className="mt-6 title-2 text-muted">
              Answer a few gentle questions about your dog or cat. From your own photos and words, we make a memorial video, a picture book your family can
              hold, and a quiet garden that friends can visit and fill with flowers.
            </p>
            <div id="hero-waitlist" className="mt-8 max-w-lg">
              <WaitlistForm />
            </div>
            <p className="mt-6 flex items-center gap-2 caption-2 text-muted">
              <Flower aria-hidden className="h-4 w-4 text-lantern" />
              The memorial page is free, forever. Nothing you share is ever deleted.
            </p>
          </div>
          <Reveal>
            <GardenScene />
          </Reveal>
        </Container>
      </section>

      {/* Keepsakes */}
      <section className="py-24">
        <Container>
          <SectionHeading
            eyebrow="What you receive"
            title="Three keepsakes made from your memories"
            lead="Most memorial pages hold a photo and a date. This one holds a whole life, in ways you can watch, read aloud and come back to."
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {keepsakes.map((k) => (
              <Reveal key={k.title} className="flex flex-col rounded-2xl border border-line bg-surface p-6">
                <k.icon aria-hidden className="h-7 w-7 text-sage" />
                <h3 className="mt-5 heading-6 text-ink">{k.title}</h3>
                <p className="mt-3 flex-1 body-3 text-muted">{k.text}</p>
                <Link href={k.href} className="mt-6 body-4 text-sage-deep underline underline-offset-4 hover:text-ink">
                  {k.link}
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="mt-16 grid items-center gap-10 lg:grid-cols-2">
            <Reveal>
              <BookMock />
            </Reveal>
            <Reveal>
              <VideoMock />
            </Reveal>
          </div>
        </Container>
      </section>

      <TaglineReveal lines={["The love does not stop when they do.", "It only needs a place to go."]} />

      {/* How it works */}
      <section className="py-16">
        <Container>
          <SectionHeading eyebrow="How it works" title="Three small steps, at your own pace" />
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <Reveal as="li" key={s.n} className="rounded-2xl border border-line bg-surface p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lantern-soft title-3 text-ink">{s.n}</span>
                <h3 className="mt-5 heading-6 text-ink">{s.title}</h3>
                <p className="mt-3 body-3 text-muted">{s.text}</p>
              </Reveal>
            ))}
          </ol>
          <div className="mt-10">
            <LinkButton href="/how-it-works" variant="quiet">
              See the whole process
            </LinkButton>
          </div>
        </Container>
      </section>

      {/* Care */}
      <section className="py-24">
        <Container>
          <div className="rounded-3xl bg-sage-soft p-8 md:p-16">
            <SectionHeading
              eyebrow="Made for the hardest week"
              title="Built for people who are grieving"
              lead="Losing them is hard enough. So we made a few promises about how this place behaves."
            />
            <div className="mt-12 grid gap-8 sm:grid-cols-2">
              {care.map((c) => (
                <div key={c.title} className="flex gap-4">
                  <c.icon aria-hidden className="mt-1 h-6 w-6 shrink-0 text-sage-deep" />
                  <div>
                    <h3 className="title-2 text-ink">{c.title}</h3>
                    <p className="mt-2 body-3 text-muted">{c.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-10">
              <LinkButton href="/our-promise" variant="quiet">
                Read our promise
              </LinkButton>
            </div>
          </div>
        </Container>
      </section>

      {/* Pricing */}
      <section className="py-16">
        <Container>
          <SectionHeading
            eyebrow="Pricing"
            title="Start free. Add keepsakes if you want them."
            lead="One payment, no subscription. A friend can also give any memorial as a gift."
          />
          <div className="mt-12">
            <PlanCards compact />
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/pricing">Compare what each includes</LinkButton>
            <LinkButton href="/pet-sympathy-gift" variant="quiet">
              Give a memorial as a gift
            </LinkButton>
          </div>
        </Container>
      </section>

      {/* Guides */}
      <section className="py-24">
        <Container>
          <SectionHeading eyebrow="Guides" title="For the days after" lead="Practical, gentle writing for people who are grieving a pet, and for the people around them." />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {guides.map((g) => (
              <Reveal key={g.slug}>
                <Link href={`/guides/${g.slug}`} className="block h-full rounded-2xl border border-line bg-surface p-6 transition-transform duration-500 ease-[var(--ease-soft)] hover:-translate-y-1">
                  <p className="caption-4 text-muted">{g.readMinutes} minute read</p>
                  <h3 className="mt-3 heading-6 text-ink">{g.title}</h3>
                  <p className="mt-3 body-3 text-muted">{g.description}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <SectionHeading eyebrow="Questions" title="What people ask before they begin" />
          <div>
            <Faq items={homeFaq} />
            <p className="mt-6 body-6 text-muted">
              More answers on the <Link href="/faq" className="underline underline-offset-4 hover:text-ink">questions page</Link>.
            </p>
          </div>
        </Container>
      </section>

      <WaitlistBand />
    </>
  );
}
