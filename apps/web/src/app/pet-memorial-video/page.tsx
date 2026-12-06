import { ProductLanding } from "@/components/product-landing";
import { CinemaPlayer } from "@/components/keepsake-story";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Pet memorial video made from your photos",
  description:
    "A pet memorial video of two to three minutes, made only from your own photos, words and their recorded sounds. Plus a short clip to share. From $39.",
  path: "/pet-memorial-video",
});

export default function Page() {
  return (
    <ProductLanding
      path="/pet-memorial-video"
      crumb="Memorial video"
      eyebrow="Pet memorial video"
      title={
        <>
          A pet memorial video
          <br className="hidden md:block" /> told in your own words
        </>
      }
      lead="Two to three minutes of their life, from the first photo you have to the last. Made from your pictures, your memories and, if you have it, the sound of their bark or purr."
      visual={<CinemaPlayer />}
      schemaName="Pet memorial video"
      schemaDescription="A memorial video for a dog or cat, made from the owner's own photos, written memories and recorded sounds, with a short vertical clip for sharing."
      planIds={["garden", "complete", "forever"]}
      story={{
        title: "Their story, in the order it happened",
        paragraphs: [
          "You choose the photos and answer a few short questions: how you found each other, what a perfect day looked like, what made them who they were. We place your photos in order and set your own words gently on screen, so the video reads like a story rather than a slideshow.",
          "If you have a recording of them, a bark at the door or a sleepy purr, it can play at the moment that fits it. Many people tell us that sound is the part they come back to most.",
          "Nothing is invented. Every name, date and line comes from you, and you watch the whole video before anyone else does.",
        ],
      }}
      includes={{
        title: "What the video includes",
        items: [
          "A landscape video of two to three minutes, in MP4, to keep and play on any screen",
          "A 15 second vertical clip sized for Instagram, TikTok and messages",
          "Up to six of your photos, your own words as gentle captions, and their recorded sounds",
          "One free remake if you want to change a word or a photo",
          "Download anytime, with no watermark",
        ],
      }}
      steps={[
        { title: "Share photos and a few memories", text: "Short answers are enough. You can skip anything you are not ready to write." },
        { title: "We put it together", text: "Usually the same day. Each video is checked by a person before it reaches you." },
        { title: "Watch it first, then decide", text: "Approve it, ask for a change, or keep it private. Share only when you want to." },
      ]}
      tagline="Some people watch it once. Some watch it every year on their birthday. Both are right."
      faq={[
        {
          q: "How long does it take to make a pet memorial video?",
          a: "Answering the questions takes about ten minutes. The video is usually ready the same day, after a person has checked it. You can take as long as you need before starting.",
        },
        {
          q: "How many photos do I need?",
          a: "One photo is enough to begin. Up to six photos makes the fullest video. Photos from phones work well, including iPhone photos.",
        },
        {
          q: "Can I add music?",
          a: "Every video comes with a soft instrumental score. If you have a recording of your pet, their own sounds can play over it at the right moment.",
        },
        {
          q: "Does the video use AI to make up scenes or a voice?",
          a: "No. We never generate a voice for your pet and never invent memories. The video is built from your photos and your words only.",
        },
        {
          q: "Can I share the video with family?",
          a: "Yes. You can download it, share the garden link, or post the short clip. It stays private until you choose to share it.",
        },
      ]}
      related={{
        href: "/guides/pet-memorial-ideas",
        label: "Read 16 pet memorial ideas",
        text: "Looking for other ways to remember them?",
      }}
    />
  );
}
