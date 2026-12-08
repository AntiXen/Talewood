"use client";

/* The picture book and the film, shown as the objects they are: a book with its cover, a film
   frame with a play button. The film's player is only downloaded when someone presses play. */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Play } from "@phosphor-icons/react";
import type { FilmProps } from "./memorial-film";
import { filmSeconds } from "./film-lines";
import { gardenSrc } from "@/components/garden/asset";
import type { Season } from "@/content/gifts";

const FilmPlayer = dynamic(() => import("./film-player"), {
  ssr: false,
  loading: () => (
    <div className="aspect-video w-full animate-pulse bg-ink/10" />
  ),
});

const linkCls =
  "mt-3 inline-flex items-center gap-1 border-b-[1.5px] border-sage pb-0.5 button-sm text-ink transition-colors duration-300 hover:border-ink focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink";

export function Keepsakes({
  name,
  season,
  film,
  storyHref,
  storyPages,
  cover,
}: {
  name: string;
  season: Season;
  film: FilmProps | null;
  storyHref: string;
  storyPages: number;
  cover: string | null;
}) {
  const [playing, setPlaying] = useState(false);
  const secs = film ? filmSeconds(film.photos.length) : 0;
  const length = `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, "0")}`;

  return (
    <section
      id="keepsakes"
      aria-labelledby="keepsakes-title"
      className="scroll-mt-20 bg-[#fbefe0] py-20 md:py-28"
    >
      <div className="mx-auto max-w-[70rem] px-5 md:px-8">
        <h2
          id="keepsakes-title"
          className="font-[family-name:var(--font-display)] text-4xl font-medium text-ink md:text-5xl"
        >
          Made from your memories
        </h2>
        <p className="mt-3 max-w-[52ch] text-lg leading-8 text-ink-soft">
          A picture book to read with the children
          {film ? `, and a short film of ${name}'s photos and your words` : ""}.
        </p>

        <div
          className={`mt-12 grid items-end gap-14 ${film ? "md:grid-cols-[1fr_1.25fr] md:gap-14" : "md:grid-cols-2"}`}
        >
          {/* the book */}
          <div>
            <Link
              href={storyHref}
              aria-label={`Open ${name}'s Story`}
              className="group block [perspective:1400px] focus-visible:outline-none"
            >
              <div className="relative mx-auto aspect-[3/4] w-[68%] max-w-[18rem] overflow-hidden rounded-l-md rounded-r-2xl bg-[#cfe0c4] shadow-[22px_30px_50px_rgba(58,34,69,0.22)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [transform:rotateY(-14deg)] group-hover:[transform:rotateY(-4deg)] group-focus-visible:ring-2 group-focus-visible:ring-ink">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={gardenSrc(`scene-${season}`)}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/25 via-white/15 to-black/5"
                />
                <span className="absolute inset-x-0 top-[12%] px-4 text-center">
                  <span className="block text-[0.65rem] uppercase tracking-[0.2em] text-ink">
                    A Talewood picture book
                  </span>
                  <span className="mt-1 block text-balance font-[family-name:var(--font-display)] text-2xl font-medium leading-tight text-ink md:text-3xl">
                    {name}&apos;s Story
                  </span>
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cover ?? gardenSrc(`tree-${season}`)}
                  alt=""
                  loading="lazy"
                  className={`absolute bottom-[12%] left-1/2 aspect-square w-[54%] -translate-x-1/2 rounded-full ${cover ? "object-cover shadow-[0_0_0_7px_rgba(255,248,239,0.85)]" : "object-contain"}`}
                />
              </div>
            </Link>
            <div className="mt-6">
              <p className="font-[family-name:var(--font-display)] text-2xl text-ink">
                {name}&apos;s Story
              </p>
              <p className="mt-1 body-5 font-normal text-ink-soft">
                {storyPages} pages · read here or print it
              </p>
              <Link href={storyHref} className={linkCls}>
                Open the book
              </Link>
            </div>
          </div>

          {/* the film */}
          {film ? (
            <div>
              <div className="overflow-hidden rounded-2xl bg-ink shadow-[0_30px_60px_rgba(58,34,69,0.2)]">
                {playing ? (
                  <FilmPlayer {...film} />
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlaying(true)}
                    aria-label={`Play the film for ${name}`}
                    className="group relative block aspect-video w-full overflow-hidden focus-visible:outline-none"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={film.photos[0]}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    />
                    <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[rgba(42,23,51,0.7)] to-transparent" />
                    <span className="absolute left-1/2 top-1/2 grid h-[4.5rem] w-[4.5rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-cream">
                      <Play
                        aria-hidden
                        className="ml-1 h-7 w-7"
                        weight="fill"
                      />
                    </span>
                    <span className="absolute bottom-4 left-5 caption-1 text-cream">
                      A film for {name} · {length}
                    </span>
                  </button>
                )}
              </div>
              <div className="mt-6">
                <p className="font-[family-name:var(--font-display)] text-2xl text-ink">
                  A film for {name}
                </p>
                <p className="mt-1 body-5 font-normal text-ink-soft">
                  {film.photos.length}{" "}
                  {film.photos.length === 1 ? "photo" : "photos"} and your
                  words, ending in the garden
                </p>
                {!playing ? (
                  <button
                    type="button"
                    onClick={() => setPlaying(true)}
                    className={linkCls}
                  >
                    Watch the film
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
