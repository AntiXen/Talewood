/**
 * The picture book. It is built only from what the family wrote in the builder: their words are
 * quoted as they wrote them, and the short lines around them are a gentle frame that tells a child
 * what happened in plain words (child grief guidance favours "died" over "went to sleep").
 * Pages whose question was left empty are skipped.
 */
import type { Answers } from "./questions";
import type { Season } from "./gifts";

export type StoryPage = {
  id: string;
  /** The book's own words, a sentence or two per line. */
  lines: string[];
  /** The family's words, shown as they wrote them. */
  quote?: string;
  /** Who the quote is from, when it helps. */
  quoteBy?: string;
  /** A photo of the pet, if the family uploaded one. */
  photo?: string | null;
  /** The garden painting behind the page. */
  scene: Season;
  /** A small painted thing on pages without a photo. */
  deco?: string;
  kind?: "cover" | "end";
};

const NOUN: Record<string, string> = { dog: "dog", cat: "cat", rabbit: "rabbit", bird: "bird", horse: "horse" };
const TOYS: Record<string, string> = { dog: "ball", cat: "mouse", rabbit: "heart", bird: "heart", horse: "heart" };

export function buildStory(input: { name: string; species: string | null; answers: Answers; photos: string[]; gardenSeason: Season }): StoryPage[] {
  const { name, answers: a } = input;
  const noun = NOUN[input.species ?? ""] ?? "friend";
  const photos = input.photos;
  let pi = 0;
  const photo = () => (photos.length ? photos[pi++ % photos.length] : null);
  const has = (k: keyof Answers) => (a[k] ?? "").trim().length > 0;
  const pages: StoryPage[] = [];

  pages.push({
    id: "cover",
    kind: "cover",
    lines: [`${name}'s Story`, `A story about a ${noun} who was very loved`],
    photo: photo(),
    scene: "summer",
  });
  pages.push({
    id: "once",
    lines: [`Once upon a time, there was a ${noun} called ${name}.`, `${name} was part of a family, and the family loved ${name} very much.`],
    photo: photo(),
    scene: "spring",
  });
  if (has("howMet"))
    pages.push({ id: "howMet", lines: [`This is how ${name} came home.`], quote: a.howMet, photo: photo(), scene: "spring" });
  if (has("nicknames"))
    pages.push({ id: "nicknames", lines: [`${name} had other names too. The family called ${name}:`], quote: a.nicknames, scene: "summer", deco: "heart" });
  if (has("favorites"))
    pages.push({
      id: "favorites",
      lines: [`These were some of ${name}'s favourite things.`],
      quote: a.favorites,
      photo: photo(),
      scene: "summer",
      deco: TOYS[input.species ?? ""] ?? "heart",
    });
  if (has("perfectDay"))
    pages.push({ id: "perfectDay", lines: [`On the very best days, this is what ${name} did.`], quote: a.perfectDay, photo: photo(), scene: "summer" });
  if (has("themness"))
    pages.push({ id: "themness", lines: [`Nobody else in the whole world was quite like ${name}.`], quote: a.themness, photo: photo(), scene: "autumn" });
  pages.push({
    id: "died",
    lines: [
      `One day, ${name}'s body stopped working, and ${name} died.`,
      `That means ${name} cannot come back, even though we wish so much that they could.`,
      `It is okay to feel sad, or cross, or very quiet. Feeling sad is one of the ways we keep loving someone.`,
    ],
    scene: "autumn",
    deco: "candle",
  });
  pages.push({
    id: "garden",
    lines: [
      `Now there is a garden for ${name}, under a big old oak tree.`,
      `Friends plant flowers there, light candles, and leave little gifts for ${name}.`,
    ],
    scene: input.gardenSeason,
    deco: "tree",
  });
  if (has("message"))
    pages.push({ id: "message", lines: [`Here is something the family wanted to say to ${name}.`], quote: a.message, photo: photo(), scene: "spring" });
  pages.push({
    id: "end",
    kind: "end",
    lines: [
      `Whenever you miss ${name}, you can look at a photo, visit the garden, or tell someone a story about them.`,
      `That way, ${name} stays with you.`,
      "The End",
    ],
    scene: "summer",
    deco: "porchlight",
  });
  return pages;
}
