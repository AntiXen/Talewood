import { ProductLanding } from "@/components/product-landing";
import { GardenScene } from "@/components/visuals";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Virtual pet memorial garden that grows",
  description:
    "A virtual pet memorial garden that follows your seasons and fills with flowers from friends and family. Every flower planted stays. From $39.",
  path: "/virtual-pet-memorial-garden",
});

export default function Page() {
  return (
    <ProductLanding
      path="/virtual-pet-memorial-garden"
      crumb="Memorial garden"
      eyebrow="Virtual pet memorial garden"
      title={
        <>
          A memorial garden
          <br className="hidden md:block" /> that keeps growing
        </>
      }
      lead="A quiet place online where friends and family can visit, plant a flower and leave a few words. Every flower stays, and the garden follows the seasons where you live."
      visual={<GardenScene />}
      schemaName="Virtual pet memorial garden"
      schemaDescription="An illustrated online memorial garden for a pet that follows the owner's real seasons, where every flower given by friends and family stays permanently."
      planIds={["garden", "complete", "forever"]}
      story={{
        title: "A place, not just a page",
        paragraphs: [
          "You choose the kind of place they loved most: a park with a bench and an old tree, a beach in the evening light, or a warm corner of home by the window.",
          "When someone visits, they can plant a flower, light a candle or leave a short voice message. Their name stays beside what they gave, so over months and years the garden fills with the people who cared.",
          "In winter the garden rests under soft snow and candlelight, never bare. When spring comes where you live, the flowers return, and we send you one quiet note to say so.",
        ],
      }}
      includes={{
        title: "What the garden includes",
        items: [
          "Three settings to choose from: park, beach or home",
          "Seasons that follow your own part of the world",
          "Free flowers, candles and hearts for every visitor",
          "Voice guestbook, so friends can leave a few spoken words",
          "Five years of the living garden, renewable, or forever with the Forever plan",
        ],
      }}
      steps={[
        { title: "Choose their place", text: "Park, beach or home. Pick the one that feels most like them." },
        { title: "Share the link", text: "Send it to family and friends by message or email. Nobody needs an account to visit." },
        { title: "Watch it fill", text: "Each flower opens over a few days and stays for good, with the name of the person who planted it." },
      ]}
      tagline="Every flower someone plants stays. Over the years, the garden becomes a picture of how loved they were."
      faq={[
        {
          q: "What is a virtual pet memorial garden?",
          a: "It is an illustrated garden online, made for one pet, where people who loved them can visit, plant flowers and leave messages. Unlike a static memorial page, it changes with the seasons and grows with every visit.",
        },
        {
          q: "Do visitors have to pay or sign up?",
          a: "No. Visiting, planting a flower, lighting a candle and signing the guestbook are free and need no account. Visitors can choose to send a special animated gift if they wish.",
        },
        {
          q: "What happens after five years?",
          a: "You can renew the living garden for another five years, or let it rest. A resting garden stays visible in its last season, and the memorial page, video and book always stay.",
        },
        {
          q: "Can I hide a message I do not want?",
          a: "Yes. You can hide any flower or message with one tap, and nobody else will see it.",
        },
      ]}
      related={{
        href: "/pet-sympathy-gift",
        label: "Give a memorial garden as a gift",
        text: "Want to give this to someone who is grieving?",
      }}
    />
  );
}
