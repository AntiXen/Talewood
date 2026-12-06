import { ProductLanding } from "@/components/product-landing";
import { BookOnScroll } from "@/components/book-3d";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Personalized pet loss book for kids",
  description:
    "A personalized pet loss book for kids, illustrated to look like your own dog or cat and written from your memories. Read on screen or print at home.",
  path: "/pet-loss-book-for-kids",
});

export default function Page() {
  return (
    <ProductLanding
      path="/pet-loss-book-for-kids"
      crumb="Storybook for children"
      eyebrow="Personalized pet loss book for kids"
      title={
        <>
          A picture book about
          <br className="hidden md:block" /> the pet they loved
        </>
      }
      lead="When a child loses their first pet, a story can say what is hard to say out loud. This one has their pet's name, their pet's face and the real things they did together."
      visual={<BookOnScroll />}
      schemaName="Personalized pet loss storybook for children"
      schemaDescription="An illustrated storybook of 8 to 12 pages about a family's own pet, drawn to resemble the pet and written only from the family's memories, delivered as a flipbook and a print file."
      planIds={["complete", "forever"]}
      story={{
        title: "Why a story helps",
        paragraphs: [
          "Children often understand loss through pictures before they can put it into words. A book gives them something to hold, to read again at bedtime, and to point at when they have a question.",
          "We draw your pet from your photos, then you look at the drawing first. Only when you say it looks like them do we make the rest of the book. Every page is written from your answers: where they slept, the game they always played, the day they came home.",
          "The words are gentle and honest. The book says that they died and that they were loved. It never pretends they went away.",
        ],
      }}
      includes={{
        title: "What the storybook includes",
        items: [
          "8 to 12 illustrated pages, drawn to look like your own pet",
          "Your pet's name, dates and real habits, never invented ones",
          "An on screen flipbook to read together on a tablet or laptop",
          "A print file sized for A4 and US Letter, with margins, for printing at home",
          "You see and approve the drawing before the book is made",
        ],
      }}
      steps={[
        { title: "Share three clear photos", text: "One of their face, one of their whole body, one from the side. Phone photos are fine." },
        { title: "Approve how they look", text: "We show you the drawing first. Ask for changes until it feels like them." },
        { title: "Read it together", text: "Open the flipbook tonight, or print it and keep it on the bookshelf." },
      ]}
      tagline="A child who can name what happened, and who has a story to return to, carries the loss a little more gently."
      faq={[
        {
          q: "What age is the book for?",
          a: "The words are written for children from about 3 to 10. Older children and adults often keep it too.",
        },
        {
          q: "Will the drawing really look like our pet?",
          a: "We draw from your photos and match their colors and markings. You approve the drawing before any page is made, and you can ask for changes.",
        },
        {
          q: "Does the book explain death?",
          a: "Gently, yes. It uses honest words like died, it says that nobody is to blame, and it ends with the things the family will always remember.",
        },
        {
          q: "Can I print it?",
          a: "Yes. You get a print file sized for A4 and US Letter. Most home printers handle it well on thicker paper.",
        },
        {
          q: "Is the storybook sold on its own?",
          a: "It is part of the Complete and Forever memorials, together with the video and the garden.",
        },
      ]}
      related={{
        href: "/guides/explaining-pet-death-to-a-child",
        label: "How to explain the death of a pet to a child",
        text: "Not sure what to say to your child?",
      }}
    />
  );
}
