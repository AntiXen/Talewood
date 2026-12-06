import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { CheckList, Container, PageHero, PlanCards, SectionHeading, WaitlistBand } from "@/components/ui";
import { pricingFaq } from "@/content/faq";
import { faqLd, pageMetadata, productLd } from "@/lib/seo";
import { renewal } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Pet memorial cost and pricing",
  description: "What an online pet memorial costs: free memorial page, or one payment of $39, $69 or $129 for the garden, video and storybook. No subscription.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <>
      <JsonLd
        data={[
          productLd({
            name: "Lanternfield pet memorial",
            description: "Online pet memorial with a memorial video, illustrated storybook and living memorial garden.",
            path: "/pricing",
            planIds: ["free", "garden", "complete", "forever"],
          }),
          faqLd(pricingFaq),
        ]}
      />
      <PageHero
        crumbs={[{ name: "Pricing", path: "/pricing" }]}
        eyebrow="Pricing"
        title="Simple pricing, one payment"
        lead="The memorial page is free for as long as you want it. Add the keepsakes you would like, once. No subscription and no surprise charges."
      />
      <section className="py-16">
        <Container>
          <PlanCards />
        </Container>
      </section>

      <section className="py-16">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="After five years" title="Renew the garden, or let it rest" />
            <p className="mt-6 body-3 text-muted">
              Garden plans keep the living garden growing for five years. When that time comes, we write to you twice, never in the week of their anniversary or
              birthday. You can renew for ${renewal.price} for another {renewal.years} years, upgrade to Forever, or simply do nothing.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-8">
            <h3 className="heading-6 text-ink">If you do not renew</h3>
            <div className="mt-6">
              <CheckList
                items={[
                  "The memorial page, video, storybook and guestbook stay online, always",
                  "Everything stays downloadable",
                  "The garden rests in its last season and stays visible",
                  "Visitors can still leave free flowers and messages",
                  "You can wake the garden again at any time",
                ]}
              />
            </div>
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container className="grid gap-12 lg:grid-cols-2">
          <SectionHeading
            eyebrow="For visitors"
            title="Gifts from friends and family"
            lead="Planting a flower, lighting a candle and signing the guestbook are always free. Visitors who want to can send a special animated gift, a butterfly release or floating lanterns, from $3. Their name appears beside it."
          />
          <SectionHeading
            eyebrow="Giving a memorial"
            title="Any plan can be a gift"
            lead="Buy any plan for a friend who has lost a pet. They receive a gentle message from you and begin whenever they are ready. Unused gifts are refundable after 90 days."
          />
        </Container>
      </section>

      <section className="py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <SectionHeading eyebrow="Questions" title="About pricing" />
          <Faq items={pricingFaq} />
        </Container>
      </section>
      <WaitlistBand />
    </>
  );
}
