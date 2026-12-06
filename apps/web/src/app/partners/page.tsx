import { CheckList, Container, PageHero, SectionHeading } from "@/components/ui";
import { WaitlistForm } from "@/components/waitlist-form";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Pet memorial referral program for partners",
  description: "A pet memorial referral program for vets, crematoriums, groomers and pet professionals. Offer families a gentle keepsake and earn 20% per referral.",
  path: "/partners",
});

export default function PartnersPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Partner program", path: "/partners" }]}
        eyebrow="Partner program"
        title="Something gentle to offer families after a loss"
        lead="Vets, crematoriums, groomers, sitters and rescues see grief every week. Our partner program gives you a kind thing to hand a family, and pays you for every memorial that follows."
      />
      <section className="py-16">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading title="What partners receive" />
            <div className="mt-6">
              <CheckList
                items={[
                  "20% of the first purchase from every family you refer",
                  "60 days of attribution from the first visit",
                  "A personal link, a QR code and a printable sympathy card with your name",
                  "A small discount code to offer families",
                  "Your own dashboard of referrals and payouts, paid automatically",
                  "A remembrance partner badge for your website",
                ]}
              />
            </div>
            <p className="mt-8 body-6 text-muted">
              Families are told, on the card and on the page, that partners may receive a referral fee. If your profession has rules about referral fees, the choice
              to take part is yours.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-8">
            <h2 className="heading-6 text-ink">Apply to become a partner</h2>
            <p className="mt-2 body-6 text-muted">We read each application ourselves. No fees and no minimums.</p>
            <div className="mt-6">
              <WaitlistForm kind="partner" cta="Apply" />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
