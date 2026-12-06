import Link from "next/link";
import { ArrowUpRight, HandHeart, LockKey, NotePencil, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { Faq } from "@/components/faq";
import { Rise, ScrollLine, SpotlightCard } from "@/components/fx";
import { HomeHero } from "@/components/home-hero";
import { JsonLd } from "@/components/json-ld";
import { KeepsakeStory } from "@/components/keepsake-story";
import { MomentsMarquee } from "@/components/moments-marquee";
import { Lantern } from "@/components/night-sky";
import { TaglineReveal } from "@/components/tagline-reveal";
import { Container, LinkButton, PlanCards, SectionHeading, WaitlistBand } from "@/components/ui";
import { homeFaq } from "@/content/home-faq";
import { guides } from "@/content/guides";
import { faqLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Online pet memorial with video, book and garden",
  description:
    "Create an online pet memorial from your own photos and words. A memorial video, a storybook for your family and a garden friends can visit. Start free.",
  path: "/",
});

const steps = [
  { n: "01", title: "Tell us about them", text: "Their name, their dates and one photo. That alone makes a free memorial page, in about two minutes." },
  { n: "02", title: "Share a few memories", text: "How you found each other, a perfect day together, what made them them. Short answers are enough." },
  { n: "03", title: "Receive your keepsakes", text: "Look over the video and the book, ask for changes, then share the garden with the people who knew them." },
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

      <HomeHero />
      <MomentsMarquee />
      <KeepsakeStory />

      {/* How it works */}
      <section className="relative overflow-hidden rounded-t-[2.5rem] bg-paper py-28 md:py-36">
        <Container>
          <Rise>
            <SectionHeading
              eyebrow="How it works"
              title="Three small steps, at your own pace"
              lead="There is no deadline. Start with a name and a photo today, and come back to the rest whenever you feel ready."
            />
          </Rise>
          <ol className="relative mt-16 space-y-6 md:pl-24">
            <ScrollLine className="left-10 top-4 hidden h-[calc(100%-2rem)] md:block" />
            {steps.map((s, i) => (
              <li key={s.n} className="relative">
                <Rise delay={i * 0.08}>
                  <span className="absolute -left-24 top-6 hidden h-20 w-20 items-center justify-center rounded-full border border-line bg-surface font-[family-name:var(--font-display)] text-3xl text-ink shadow-[0_10px_30px_rgba(28,27,24,0.06)] md:flex">
                    {s.n}
                  </span>
                  <SpotlightCard className="grid gap-4 rounded-3xl border border-line bg-surface p-8 md:grid-cols-[1fr_1.4fr] md:items-center md:p-10">
                    <h3 className="display-5 text-ink">
                      <span className="mr-3 text-muted md:hidden">{s.n}</span>
                      {s.title}
                    </h3>
                    <p className="body-3 text-muted md:title-2">{s.text}</p>
                  </SpotlightCard>
                </Rise>
              </li>
            ))}
          </ol>
          <div className="mt-12 md:pl-24">
            <LinkButton href="/how-it-works" variant="quiet">
              See the whole process
            </LinkButton>
          </div>
        </Container>
      </section>

      <TaglineReveal lines={["The love does not stop when they do.", "It only needs a place to go."]} />

      {/* Care: bento */}
      <section className="py-28 md:py-36">
        <Container>
          <Rise>
            <SectionHeading
              eyebrow="Made for the hardest week"
              title="Built for people who are grieving"
              lead="Losing them is hard enough. So we made a few promises about how this place behaves."
            />
          </Rise>
          <div className="mt-14 grid gap-5 md:grid-cols-3 md:grid-rows-2">
            <Rise className="md:row-span-2">
              <SpotlightCard className="grain relative flex h-full min-h-[420px] flex-col justify-end overflow-hidden rounded-3xl bg-night p-8 text-paper">
                <div className="absolute inset-0 -z-10" aria-hidden="true">
                  <div className="absolute left-1/2 top-[30%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(242,196,109,0.3),transparent_60%)]" />
                </div>
                <div className="tw-float absolute left-1/2 top-[22%] -translate-x-1/2" aria-hidden="true">
                  <Lantern size={54} />
                </div>
                <p className="caption-3 uppercase tracking-[0.2em] text-glow">Leave a porchlight on</p>
                <h3 className="mt-3 display-5 moon-ink">A light for every visit</h3>
                <p className="mt-3 body-3 text-paper/70">
                  Friends can leave a light burning on the memorial. You see every one, with their name and a few words if they wrote some.
                </p>
              </SpotlightCard>
            </Rise>
            {care.map((c, i) => (
              <Rise key={c.title} delay={i * 0.06}>
                <SpotlightCard className="flex h-full flex-col rounded-3xl border border-line bg-surface p-8">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-soft">
                    <c.icon aria-hidden className="h-6 w-6 text-sage-deep" />
                  </span>
                  <h3 className="mt-6 heading-6 text-ink">{c.title}</h3>
                  <p className="mt-2 body-3 text-muted">{c.text}</p>
                </SpotlightCard>
              </Rise>
            ))}
          </div>
          <div className="mt-10">
            <LinkButton href="/our-promise" variant="quiet">
              Read our promise
            </LinkButton>
          </div>
        </Container>
      </section>

      {/* Pricing */}
      <section className="py-20">
        <Container>
          <Rise>
            <SectionHeading
              eyebrow="Pricing"
              title="Start free. Add keepsakes if you want them."
              lead="One payment, no subscription. A friend can also give any memorial as a gift."
            />
          </Rise>
          <Rise className="mt-14">
            <PlanCards compact />
          </Rise>
          <div className="mt-10 flex flex-wrap gap-3">
            <LinkButton href="/pricing">Compare what each includes</LinkButton>
            <LinkButton href="/pet-sympathy-gift" variant="quiet">
              Give a memorial as a gift
            </LinkButton>
          </div>
        </Container>
      </section>

      {/* Guides */}
      <section className="py-28">
        <Container>
          <Rise>
            <SectionHeading eyebrow="Guides" title="For the days after" lead="Practical, gentle writing for people who are grieving a pet, and for the people around them." />
          </Rise>
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            {guides.map((g, i) => (
              <Rise key={g.slug} delay={i * 0.08}>
                <SpotlightCard className="group h-full rounded-3xl border border-line bg-surface transition-shadow duration-500 hover:shadow-[0_24px_60px_rgba(28,27,24,0.08)]">
                  <Link href={`/guides/${g.slug}`} className="flex h-full flex-col p-8">
                    <div className="flex items-center justify-between">
                      <p className="caption-4 text-muted">{g.readMinutes} minute read</p>
                      <ArrowUpRight
                        aria-hidden
                        className="h-5 w-5 text-muted transition-transform duration-500 ease-[var(--ease-soft)] group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-ink"
                      />
                    </div>
                    <h3 className="mt-6 display-5 text-ink">{g.title}</h3>
                    <p className="mt-4 body-3 text-muted">{g.description}</p>
                  </Link>
                </SpotlightCard>
              </Rise>
            ))}
          </div>
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-20">
        <Container className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <SectionHeading eyebrow="Questions" title="What people ask before they begin" />
          <div>
            <Faq items={homeFaq} />
            <p className="mt-6 body-6 text-muted">
              More answers on the{" "}
              <Link href="/faq" className="underline underline-offset-4 hover:text-ink">
                questions page
              </Link>
              .
            </p>
          </div>
        </Container>
      </section>

      <WaitlistBand />
    </>
  );
}
