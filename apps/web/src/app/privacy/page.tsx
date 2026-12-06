import { Container, PageHero } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata({ title: "Privacy", description: `How ${site.name} handles your information.`, path: "/privacy", noindex: true });

export default function PrivacyPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Privacy", path: "/privacy" }]} title="Privacy" lead="Draft for review before launch. The final version will be checked by a lawyer." />
      <section className="py-12">
        <Container className="prose-lf max-w-[680px]">
          <h2>What we collect</h2>
          <p>Your email address, the photos, words and recordings you choose to share about your pet, and the messages visitors leave in a garden.</p>
          <h2>What we do with it</h2>
          <p>We use it only to make and show your memorial, to send the few emails you agreed to, and to keep the service safe. We do not sell or share it with advertisers.</p>
          <h2>Photos and location</h2>
          <p>Before a photo is shown anywhere, we remove hidden location data that phones add to pictures. Your original files are kept privately.</p>
          <h2>Private memorials</h2>
          <p>Private and link only memorials are hidden from search engines and from any public directory.</p>
          <h2>Your choices</h2>
          <p>You can download everything, correct it, or ask us to delete your account at any time. Write to {site.email}.</p>
          <h2>Payments</h2>
          <p>Payments are handled by our payment partner, who acts as the seller of record. We never see or store your card details.</p>
        </Container>
      </section>
    </>
  );
}
