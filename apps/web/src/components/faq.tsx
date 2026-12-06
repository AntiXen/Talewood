"use client";

import { track } from "@/lib/analytics";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";

export type FaqItem = { q: string; a: string };

/** Plain question and answer HTML (good for AI answers), opened with native details/summary. */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {items.map((f) => (
        <details
          key={f.q}
          className="group px-6 py-5"
          onToggle={(e) => {
            if ((e.currentTarget as HTMLDetailsElement).open) track("faq_open", { question: f.q });
          }}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg [&::-webkit-details-marker]:hidden">
            <h3 className="title-2 text-ink">{f.q}</h3>
            <CaretDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition-transform duration-500 ease-[var(--ease-soft)] group-open:rotate-180" />
          </summary>
          <p className="mt-3 max-w-2xl body-3 text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
