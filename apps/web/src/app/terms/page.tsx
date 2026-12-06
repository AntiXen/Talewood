import { Container, PageHero } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";
import { renewal, site } from "@/lib/site";

export const metadata = pageMetadata({ title: "Terms", description: `The terms for using ${site.name}.`, path: "/terms", noindex: true });

export default function TermsPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Terms", path: "/terms" }]} title="Terms" lead="Draft for review before launch. The final version will be checked by a lawyer." />
      <section className="py-12">
        <Container className="prose-lf max-w-[680px]">
          <h2>Who can use it</h2>
          <p>Accounts are for adults aged 18 and over. Children are welcome to read a family&rsquo;s storybook and visit a garden with a parent.</p>
          <h2>Your content</h2>
          <p>You keep ownership of everything you upload. You give us permission to store it and use it only to create and show your memorial.</p>
          <h2>Plans and renewal</h2>
          <p>
            Paid plans are one time payments. Garden plans include five years of the living garden, renewable for ${renewal.price} for each further {renewal.years}{" "}
            years. Memorial pages, videos, storybooks and guestbooks remain available whether or not a garden is renewed.
          </p>
          <h2>Visitor messages</h2>
          <p>Memorial owners can hide any message. We remove content that is abusive or unlawful.</p>
          <h2>Partner referrals</h2>
          <p>Some families arrive through partners who may receive a referral fee. This never changes the price you pay.</p>
          <h2>Contact</h2>
          <p>{site.email}</p>
        </Container>
      </section>
    </>
  );
}
