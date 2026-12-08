"use client";

/* The film and the picture book, offered together under the garden. The film's player is only
   downloaded when someone presses play. */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { BookOpenText, Play } from "@phosphor-icons/react";
import type { FilmProps } from "./memorial-film";
import { gardenSrc } from "@/components/garden/asset";

const FilmPlayer = dynamic(() => import("./film-player"), {
  ssr: false,
  loading: () => <div className="aspect-video w-full animate-pulse bg-ink/10" />,
});

export function Keepsakes({ film, storyHref, poster }: { film: FilmProps | null; storyHref: string; poster: string | null }) {
  const [playing, setPlaying] = useState(false);
  const name = film?.name ?? "";
  return (
    <section aria-labelledby="keepsakes-title" className="mx-auto max-w-5xl px-6 pt-16">
      <h2 id="keepsakes-title" className="display-5 text-ink">
        Keepsakes
      </h2>
      <div className="mt-6 grid gap-5 md:grid-cols-[1.6fr_1fr]">
        {film ? (
          <div className="overflow-hidden rounded-3xl border border-line bg-surface">
            {playing ? (
              <FilmPlayer {...film} />
            ) : (
              <button type="button" onClick={() => setPlaying(true)} className="group relative block aspect-video w-full overflow-hidden" aria-label={`Play the film for ${name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={poster ?? gardenSrc(`scene-${film.season}`)} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/10 to-transparent" />
                <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-110">
                  <Play aria-hidden className="ml-1 h-7 w-7" weight="fill" />
                </span>
                <span className="absolute bottom-4 left-5 text-left">
                  <span className="block font-[family-name:var(--font-display)] text-2xl text-cream">A film for {name}</span>
                  <span className="caption-2 text-cream/85">Their photos and your words</span>
                </span>
              </button>
            )}
          </div>
        ) : null}
        <Link href={storyHref} className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-line bg-[#fff3e2] p-6 transition-colors duration-300 hover:bg-[#ffecd4]">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-cream text-ink">
            <BookOpenText aria-hidden className="h-6 w-6" />
          </span>
          <span className="mt-8">
            <span className="block font-[family-name:var(--font-display)] text-2xl text-ink">Read {name ? `${name}'s` : "the"} story</span>
            <span className="mt-1 block body-6 text-ink-soft">A picture book made from your memories, gentle enough for children. Read it here or print it.</span>
          </span>
          <span className="mt-6 inline-flex items-center gap-1 button-sm text-ink">
            Open the book <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">→</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
