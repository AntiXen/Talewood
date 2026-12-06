import { Container, PageHero, WaitlistBand } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";
import { renewal } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Our promise: memorials that last",
  description: "What we promise about every memorial: nothing deleted, free downloads, a named successor, and at least 12 months of access if we ever close.",
  path: "/our-promise",
});

const promises = [
  {
    title: "Nothing you share is ever deleted by us",
    text: "Your photos and recordings are kept exactly as you uploaded them. We make copies for the video and the book, and never touch the originals.",
  },
  {
    title: "You can take everything with you",
    text: "One click downloads every photo, voice note, the video, the book and the guestbook. Free, at any time, for as long as the memorial exists.",
  },
  {
    title: "The memorial outlives any plan",
    text: `The page, the video, the book and the guestbook stay online whether or not you renew. Garden plans cover five years of the living garden; after that you may renew for $${renewal.price} or let it rest. A resting garden stays visible.`,
  },
  {
    title: "Someone you trust can look after it",
    text: "You can name a successor. If your account is inactive for two years, they receive access to the memorial.",
  },
  {
    title: "If we ever close",
    text: "We will give at least 12 months of notice. During that time every memorial stays readable and every download stays open.",
  },
  {
    title: "Nothing is made up",
    text: "Every word in a video or book comes from what you told us. We will never create a voice for your pet or a chat that pretends to be them.",
  },
  {
    title: "No pressure, especially in the first week",
    text: "No countdown timers. No sales emails in the first seven days. One gentle reminder at most if you leave halfway, then nothing.",
  },
  {
    title: "Your information is never sold",
    text: "We do not sell or share your information or your visitors' information with advertisers. Ever.",
  },
];

export default function PromisePage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Our promise", path: "/our-promise" }]}
        eyebrow="Our promise"
        title="A memorial should last longer than a company"
        lead="People trust us with the last photos they have. These are the commitments we make in return, and we will not weaken them later."
      />
      <section className="py-16">
        <Container>
          <ol className="grid gap-6 md:grid-cols-2">
            {promises.map((p, i) => (
              <li key={p.title} className="rounded-2xl border border-line bg-surface p-8">
                <p className="caption-3 text-lantern">Promise {i + 1}</p>
                <h2 className="mt-3 heading-6 text-ink">{p.title}</h2>
                <p className="mt-3 body-3 text-muted">{p.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      <WaitlistBand />
    </>
  );
}
