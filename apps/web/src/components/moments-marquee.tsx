import { Flower, Heart, Lightbulb, BookOpen, ChatCircle, Butterfly } from "@phosphor-icons/react/dist/ssr";

/* Sample moments from memorial gardens, shown as an example of what visitors leave. */
const moments = [
  { icon: Flower, text: "Maya planted a sunflower for Biscuit" },
  { icon: Lightbulb, text: "Uncle Ray left a porchlight on for Pepper" },
  { icon: ChatCircle, text: "Ana wrote: she always sat by the blue door" },
  { icon: Butterfly, text: "The Okafor family released butterflies for Juno" },
  { icon: BookOpen, text: "Leo read Milo's storybook at bedtime" },
  { icon: Heart, text: "Twelve friends visited Clover on her birthday" },
  { icon: Flower, text: "Grandma Ruth planted lavender for Tofu" },
  { icon: Lightbulb, text: "Sam left a porchlight on for Bear" },
];

export function MomentsMarquee() {
  const row = [...moments, ...moments];
  return (
    <section data-dark aria-label="Moments from memorial gardens" className="relative overflow-hidden bg-night py-10">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-night to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-night to-transparent" />
      <ul className="tw-marquee flex w-max gap-4">
        {row.map((m, i) => (
          <li
            key={i}
            aria-hidden={i >= moments.length}
            className="flex shrink-0 items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 body-6 text-paper/80"
          >
            <m.icon aria-hidden className="h-4 w-4 text-glow" weight="fill" />
            {m.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
