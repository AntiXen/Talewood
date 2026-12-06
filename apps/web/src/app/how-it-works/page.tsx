import { Container, LinkButton, PageHero, WaitlistBand } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "How to make a pet memorial online",
  description: "How to make a pet memorial online in three gentle steps: share the basics, add a few memories, then receive your video, storybook and garden.",
  path: "/how-it-works",
});

const steps = [
  {
    title: "Share the basics",
    time: "About 2 minutes",
    text: "Their name, the kind of animal they were, the day they came home or were born, the day they died, and one photo you love. That is all it takes to open a free memorial page you can share.",
    detail: ["You do not need an account to begin", "Everything saves as you go", "Come back from any device within 30 days"],
  },
  {
    title: "Add a few memories",
    time: "About 10 minutes, whenever you are ready",
    text: "A handful of short questions: how you found each other, a perfect happy day, how you looked after them, and why they mattered. Each one has a small guide, so you are never facing a blank page.",
    detail: ["Every question can be skipped", "Add up to five more photos", "Record a sound of theirs or a short voice note of your own"],
  },
  {
    title: "Choose the keepsakes",
    time: "One payment, or free",
    text: "Keep the free page, or add the garden and video, the storybook, or the Forever garden. A friend may already have given one to you.",
    detail: ["No subscription", "Upgrade later and pay only the difference"],
  },
  {
    title: "See everything first",
    time: "Usually the same day",
    text: "A person checks every video and book before it reaches you. Then you look it over, privately, and ask for any change you want.",
    detail: ["Nothing is public until you approve it", "One free remake of the video and book"],
  },
  {
    title: "Open the garden to the people who loved them",
    time: "Whenever you choose",
    text: "Pick a setting, share the link, and let friends plant flowers and leave words. The garden follows your seasons and gathers everyone again on their birthday and anniversary.",
    detail: ["Visitors need no account", "Hide any message with one tap"],
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "How it works", path: "/how-it-works" }]}
        eyebrow="How it works"
        title="How to make a pet memorial online"
        lead="It takes about two minutes to begin and you can stop whenever you need to. Here is everything that happens, from the first question to the garden."
      />
      <section className="py-16">
        <Container>
          <ol className="relative max-w-3xl space-y-10 border-l border-line pl-8">
            {steps.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="absolute -left-[49px] flex h-8 w-8 items-center justify-center rounded-full border border-line bg-lantern-soft title-4 text-ink">
                  {i + 1}
                </span>
                <p className="caption-4 uppercase tracking-wider text-sage">{s.time}</p>
                <h2 className="mt-2 heading-5 text-ink">{s.title}</h2>
                <p className="mt-3 body-3 text-muted">{s.text}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {s.detail.map((d) => (
                    <li key={d} className="rounded-full border border-line bg-surface px-3 py-1 caption-4 text-ink">
                      {d}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="mt-12 flex flex-wrap gap-3">
            <LinkButton href="#waitlist">Save my place</LinkButton>
            <LinkButton href="/pricing" variant="quiet">
              See pricing
            </LinkButton>
          </div>
        </Container>
      </section>
      <WaitlistBand />
    </>
  );
}
