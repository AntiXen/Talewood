// One place to change the brand, domain, prices and contact details.

export const site = {
  name: "Talewood",
  // Live address until talewood.com is bought; then change this (or set NEXT_PUBLIC_SITE_URL) and redeploy.
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://talewood.amitghosh-115127.workers.dev").replace(/\/$/, ""),
  tagline: "An online pet memorial where their story keeps growing",
  description:
    "Create an online pet memorial from your own photos and words: a memorial video, a picture book for your family, and a quiet garden friends can visit.",
  email: "hello@talewood.com",
  company: "ZeeTech",
  locale: "en_US",
  twitter: undefined as string | undefined,
};

export type PlanId = "free" | "garden" | "complete" | "forever";

export const plans: {
  id: PlanId;
  name: string;
  price: number;
  blurb: string;
  includes: string[];
  highlight?: boolean;
}[] = [
  {
    id: "free",
    name: "Free page",
    price: 0,
    blurb: "A simple page with their photo, their dates and their story.",
    includes: [
      "Memorial page with photo gallery",
      "Guestbook for family and friends",
      "Free flowers and candles from visitors",
      "Stays online for as long as you want it",
    ],
  },
  {
    id: "garden",
    name: "Garden and video",
    price: 39,
    blurb: "A living garden and a memorial video made from your memories.",
    includes: [
      "Everything in the free page",
      "Living memorial garden for five years",
      "Memorial video, plus a short clip for sharing",
      "Voice guestbook",
    ],
  },
  {
    id: "complete",
    name: "Complete",
    price: 69,
    highlight: true,
    blurb: "The garden, the video and a picture book your family can keep.",
    includes: [
      "Everything in Garden and video",
      "Illustrated storybook of their life, 8 to 12 pages",
      "Flipbook to read on screen",
      "Print file sized for A4 and US Letter",
    ],
  },
  {
    id: "forever",
    name: "Forever",
    price: 129,
    blurb: "Everything, with a garden that never needs renewing.",
    includes: [
      "Everything in Complete",
      "The garden stays alive with no renewal, ever",
      "A remembrance video after each of the first three anniversaries",
    ],
  },
];

export const renewal = { price: 29, years: 5 };

export const nav = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/guides", label: "Guides" },
  { href: "/our-promise", label: "Our promise" },
];

export const footerNav = [
  {
    title: "Memorials",
    links: [
      { href: "/virtual-pet-memorial-garden", label: "Memorial garden" },
      { href: "/pet-memorial-video", label: "Memorial video" },
      { href: "/pet-loss-book-for-kids", label: "Storybook for children" },
      { href: "/pet-sympathy-gift", label: "Gift a memorial" },
    ],
  },
  {
    title: "Learn",
    links: [
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/faq", label: "Questions" },
      { href: "/guides", label: "Guides" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/our-promise", label: "Our promise" },
      { href: "/partners", label: "Partner program" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];
