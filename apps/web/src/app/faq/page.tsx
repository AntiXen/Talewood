import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { Container, PageHero, WaitlistBand } from "@/components/ui";
import { generalFaq } from "@/content/faq";
import { faqLd, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Pet memorial questions, answered",
  description: "Answers about creating an online pet memorial: privacy, AI, pricing, downloads, renewals and what happens to a memorial over time.",
  path: "/faq",
});

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqLd(generalFaq)} />
      <PageHero
        crumbs={[{ name: "Questions", path: "/faq" }]}
        eyebrow="Questions"
        title="Questions, answered plainly"
        lead={
          <>
            If something is not covered here, write to us at{" "}
            <a className="underline underline-offset-4 hover:text-ink" href={`mailto:${site.email}`}>
              {site.email}
            </a>
            . A person reads every message.
          </>
        }
      />
      <section className="py-16">
        <Container className="max-w-3xl">
          <Faq items={generalFaq} />
        </Container>
      </section>
      <WaitlistBand />
    </>
  );
}
