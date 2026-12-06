import { ProductLanding } from "@/components/product-landing";
import { GardenScene } from "@/components/visuals";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Pet sympathy gift: give a memorial garden",
  description:
    "A pet sympathy gift that means more than flowers: give a friend a memorial garden, video and storybook for their dog or cat. They start when ready.",
  path: "/pet-sympathy-gift",
});

export default function Page() {
  return (
    <ProductLanding
      path="/pet-sympathy-gift"
      crumb="Gift a memorial"
      eyebrow="Pet sympathy gift"
      title={
        <>
          A pet sympathy gift
          <br className="hidden md:block" /> that will not wilt
        </>
      }
      lead="When a friend loses a dog or cat, it is hard to know what to send. Give them a memorial for their pet, and let them open it whenever they feel ready."
      visual={<GardenScene petName="Milo" years="2013 to 2025" />}
      schemaName="Pet memorial gift"
      schemaDescription="A gift of a pet memorial garden, memorial video and storybook, sent to a grieving friend who completes it whenever they are ready."
      planIds={["garden", "complete", "forever"]}
      story={{
        title: "A gift they can open in their own time",
        paragraphs: [
          "You choose the memorial and add a short note. Your friend receives a quiet message from you, never a sales email, saying that a memorial for their pet is waiting whenever they would like it.",
          "There is no deadline. Some people start the same evening. Some wait a few months. The gift does not expire.",
          "Once their garden is open, your name is the first one in it.",
        ],
      }}
      includes={{
        title: "What your friend receives",
        items: [
          "A gentle message from you, with your own note",
          "The memorial you chose: Garden and video, Complete, or Forever",
          "No expiry date, they begin whenever they are ready",
          "Your name beside the first flower in their garden",
          "A full refund to you if the gift is never used after 90 days, on request",
        ],
      }}
      steps={[
        { title: "Choose the memorial", text: "Pick the keepsakes and write a short note. It takes about two minutes." },
        { title: "We send your message", text: "Calm and personal, with no prices and no pressure." },
        { title: "They begin when ready", text: "Days or months later. We keep the gift safe until then." },
      ]}
      faq={[
        {
          q: "What is a good sympathy gift for someone who lost a pet?",
          a: "Something that honors the pet by name tends to mean the most: a memorial, a portrait or a donation in their name. A memorial garden also lets everyone else who knew the pet take part.",
        },
        {
          q: "Will my friend see the price?",
          a: "No. The message they receive never mentions a price.",
        },
        {
          q: "Can I choose when the message is sent?",
          a: "Yes. Send it right away or pick a date, for example a few days after the loss, or on the pet's birthday.",
        },
        {
          q: "What if they never use it?",
          a: "If the gift is still unused after 90 days, we refund you in full when you ask.",
        },
      ]}
      related={{
        href: "/guides/pet-memorial-ideas",
        label: "Read 16 pet memorial ideas",
        text: "Looking for other ways to help a grieving friend?",
      }}
    />
  );
}
