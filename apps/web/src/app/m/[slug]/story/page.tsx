import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadMemorialPage } from "@/lib/server/memorials";
import { buildStory } from "@/content/story";
import { seasonFor } from "@/content/gifts";
import { mediaUrl } from "@/lib/client/api";
import { PrintedBook, StoryBook } from "./story-book";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadMemorialPage(slug);
  if (!data) return { title: "Story not found", robots: { index: false } };
  return {
    title: `${data.memorial.pet_name}'s Story`,
    description: `A picture book about ${data.memorial.pet_name}, made from the family's own memories.`,
    robots: { index: false, follow: true },
  };
}

export default async function StoryPage({ params }: Props) {
  const { slug } = await params;
  const data = await loadMemorialPage(slug);
  if (!data) notFound();
  const { memorial: m, media } = data;
  const photos = media.filter((x) => x.kind === "photo");
  const hero = photos.find((p) => p.id === m.hero_media_id);
  // the chosen photo opens the book, the rest follow in the family's order
  const ordered = [...(hero ? [hero] : []), ...photos.filter((p) => p !== hero)].map((p) => mediaUrl(p.storage_key));
  const pages = buildStory({ name: m.pet_name, species: m.species, answers: m.answers, photos: ordered, gardenSeason: seasonFor(m.hemisphere) });
  return (
    <>
      <StoryBook pages={pages} name={m.pet_name} back={`/m/${m.slug}`} />
      <PrintedBook pages={pages} name={m.pet_name} />
    </>
  );
}
