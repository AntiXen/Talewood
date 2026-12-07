/**
 * The gentle questions of the memorial builder. Every answer is optional except the name.
 * Nothing on a memorial is ever written for the owner: the page shows only these answers.
 */
export type MemoryQuestion = { id: string; label: string; hint: string; heading: string; rows?: number };

export const species = [
  { id: "dog", label: "Dog" },
  { id: "cat", label: "Cat" },
  { id: "rabbit", label: "Rabbit" },
  { id: "bird", label: "Bird" },
  { id: "horse", label: "Horse" },
  { id: "other", label: "Another companion" },
] as const;

export type SpeciesId = (typeof species)[number]["id"];

export const memoryQuestions: MemoryQuestion[] = [
  {
    id: "howMet",
    heading: "How we found each other",
    label: "How did you find each other?",
    hint: "A shelter, a friend's litter, a cardboard box by the road. A sentence is enough.",
  },
  {
    id: "perfectDay",
    heading: "A perfect day together",
    label: "What did a perfect day with them look like?",
    hint: "Where you walked, what they waited for, how the day ended.",
  },
  {
    id: "themness",
    heading: "What made them them",
    label: "What made them who they were?",
    hint: "The habits, sounds and small rituals only your family would know.",
  },
  {
    id: "favorites",
    heading: "Favorite things",
    label: "What were their favorite things?",
    hint: "A toy, a spot in the sun, a person, a food they were not supposed to have.",
    rows: 2,
  },
  {
    id: "nicknames",
    heading: "Names we called them",
    label: "Did they have nicknames?",
    hint: "Optional.",
    rows: 1,
  },
  {
    id: "message",
    heading: "What we want to say",
    label: "Is there anything you want to say to them?",
    hint: "Optional. You can keep this private by leaving the memorial private.",
  },
];

export type Answers = Partial<Record<(typeof memoryQuestions)[number]["id"], string>>;

export const LIMITS = {
  name: 60,
  answer: 2000,
  photos: 40,
  photoBytes: 12 * 1024 * 1024,
  audioBytes: 6 * 1024 * 1024,
  guestName: 60,
  guestMessage: 800,
};
