import type { FaqItem } from "@/components/faq";
import { renewal } from "@/lib/site";

export const pricingFaq: FaqItem[] = [
  {
    q: "How much does an online pet memorial cost?",
    a: `The memorial page is free and stays online for as long as you want it. Keepsakes are a single payment: $39 for the garden and video, $69 adds the illustrated storybook, and $129 makes the garden permanent. There is no subscription.`,
  },
  {
    q: "What does the five year garden mean?",
    a: `Garden plans keep the living garden growing for five years: seasons, new flowers and gatherings. After that you can renew for $${renewal.price} for another ${renewal.years} years, or upgrade to Forever. If you do neither, the garden rests in its last season and stays visible.`,
  },
  {
    q: "Is anything deleted if I do not renew?",
    a: "No. The memorial page, video, storybook and guestbook stay online and downloadable forever. Only the living parts of the garden pause.",
  },
  {
    q: "Can I upgrade later?",
    a: "Yes. You can move from the free page to any plan, or from one plan to another, and you only pay the difference.",
  },
  {
    q: "Do visitors have to pay anything?",
    a: "No. Visiting, signing the guestbook and planting a flower are always free. Visitors can choose to send a special animated gift, from $3.",
  },
  {
    q: "Is there a refund?",
    a: "If the video or storybook does not feel right after the free remake, write to us within 14 days and we will refund you.",
  },
];

export const generalFaq: FaqItem[] = [
  {
    q: "Who is Lanternfield for?",
    a: "For anyone who has lost a dog, cat or other companion, or who is preparing to. And for friends who want to give something more lasting than flowers.",
  },
  {
    q: "How long does it take to create a memorial?",
    a: "The first step takes about two minutes and already makes a free memorial page. Adding memories for the video and book takes around ten more minutes, and you can pause at any point.",
  },
  {
    q: "Do you use AI?",
    a: "We use software to lay out the video and to draw your pet in a storybook style from your photos. We never use it to invent memories, write things you did not say, or make your pet speak. A person checks every video and book before you see it.",
  },
  {
    q: "Who can see the memorial?",
    a: "Only you, until you choose to share it. You can make it public, keep it to people with the link, and hide any message at any time. Private memorials never appear in search engines.",
  },
  {
    q: "Can I download everything?",
    a: "Yes. One click downloads every photo, voice note, the video, the book and the guestbook in a single file.",
  },
  {
    q: "What happens to the memorial if something happens to me?",
    a: "You can name a successor. If your account is inactive for two years, they receive access to look after it.",
  },
  {
    q: "What if Lanternfield closes?",
    a: "Every memorial stays readable for at least 12 months after any closure notice, and downloads stay open during that time. This is written into our promise.",
  },
  {
    q: "How can I give to a rescue in my pet's memory?",
    a: "Each garden has a button that takes you or your visitors straight to a rescue's own donation page. The gift goes directly from you to the rescue.",
  },
  ...pricingFaq,
];
