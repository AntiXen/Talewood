"use client";

import { useId, useState } from "react";
import { Eye, EyeSlash, List, Lock, Trash, X } from "@phosphor-icons/react";
import { flowerVariants, GIFT_LIMITS, giftByKind, giftGroups, gifts as giftTypes, type GiftKind, type Season } from "@/content/gifts";
import { api } from "@/lib/client/api";
import { track } from "@/lib/analytics";
import { inputCls, primaryBtn, quietBtn } from "@/components/app/form";
import { GardenWorld, type SceneGift } from "./garden-world";

type Gift = SceneGift & { hidden: number };

const thanks = (kind: GiftKind, variant: string | null) =>
  kind === "flower"
    ? `Thank you. Your ${flowerVariants.find((f) => f.id === variant)?.label.toLowerCase() ?? "flower"} is planted. It will grow and open over the next seven days.`
    : kind === "porchlight"
      ? "Thank you. Your porchlight is on."
      : kind === "candle" || kind === "tealight"
        ? "Thank you. Your light is lit."
        : "Thank you. It is in the garden now.";

const label = (g: { kind: string; variant: string | null }) =>
  g.kind === "flower" ? (flowerVariants.find((f) => f.id === g.variant)?.label ?? "Flower") : (giftByKind(g.kind)?.label ?? g.kind);

export function GardenSection({
  memorialId,
  petName,
  centerpiece,
  season,
  resting,
  canGive,
  owner,
  initial,
  messages = [],
}: {
  memorialId: string;
  petName: string;
  centerpiece: string;
  season: Season;
  resting: boolean;
  canGive: boolean;
  owner: boolean;
  initial: Gift[];
  /** Guestbook messages, shown beside the garden with the notes left on gifts. */
  messages?: { id: string; name: string; message: string; created_at: string }[];
}) {
  const id = useId();
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<GiftKind>("flower");
  const [variant, setVariant] = useState<string>("rose");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const [newest, setNewest] = useState<string | null>(null);
  const visible = list.filter((g) => !g.hidden);
  const counts = {} as Record<string, number>;
  for (const g of visible) {
    const k = g.kind === "flower" ? "flower" : giftByKind(g.kind)?.light ? "light" : "other";
    counts[k] = (counts[k] ?? 0) + 1;
  }

  async function give(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      const r = await api<{ gift: Gift }>(`/api/memorials/${memorialId}/gifts`, {
        method: "POST",
        json: { kind, variant: kind === "flower" ? variant : undefined, name, note: note || undefined, website: (e.target as HTMLFormElement).website?.value },
      });
      setList((cur) => [...cur, r.gift]);
      setNewest(r.gift.id);
      setMessage(thanks(kind, kind === "flower" ? variant : null));
      setState("done");
      setNote("");
      track("cta_click", { action: `gift_${kind}` });
    } catch (err) {
      setMessage((err as Error).message);
      setState("error");
    }
  }

  async function toggle(g: Gift) {
    setList((cur) => cur.map((x) => (x.id === g.id ? { ...x, hidden: x.hidden ? 0 : 1 } : x)));
    await api(`/api/memorials/${memorialId}/gifts`, { method: "PATCH", json: { giftId: g.id, hidden: !g.hidden } }).catch(() => {});
  }
  async function remove(g: Gift) {
    setList((cur) => cur.filter((x) => x.id !== g.id));
    await api(`/api/memorials/${memorialId}/gifts?giftId=${g.id}`, { method: "DELETE" }).catch(() => {});
  }

  const summary = [
    counts.flower ? `${counts.flower} ${counts.flower === 1 ? "flower" : "flowers"}` : "",
    counts.light ? `${counts.light} ${counts.light === 1 ? "light" : "lights"}` : "",
    counts.other ? `${counts.other} ${counts.other === 1 ? "keepsake" : "keepsakes"}` : "",
  ].filter(Boolean);

  const notes = [
    ...visible.filter((g) => g.note).map((g) => ({ id: g.id, name: g.giver_name, text: g.note as string, at: g.created_at, what: label(g) })),
    ...messages.map((m) => ({ id: m.id, name: m.name, text: m.message, at: m.created_at, what: "" })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 24);
  const glass = "border border-white/50 bg-cream/50 shadow-[0_10px_30px_rgba(58,34,69,0.14)] backdrop-blur-md";

  return (
    <>
      <section aria-labelledby={`${id}-title`} data-immersive className="relative h-[100svh] min-h-[560px] w-full overflow-hidden">
        <GardenWorld gifts={visible} season={season} petName={petName} centerpiece={centerpiece} resting={resting} highlightId={newest} />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 md:p-6">
          <div className={`pointer-events-auto max-w-[17rem] rounded-3xl p-4 md:max-w-sm md:p-5 ${glass}`}>
            <h2 id={`${id}-title`} className="font-[family-name:var(--font-display)] text-2xl font-medium leading-tight text-ink md:display-5">
              {petName}&apos;s garden
            </h2>
            <p className="mt-1 caption-2 text-ink-soft">
              {summary.length ? `${summary.join(", ")} from people who visited.` : `Be the first to leave something for ${petName}.`}
            </p>
            {canGive && !resting ? (
              <button type="button" className={`${primaryBtn} mt-3`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={`${id}-panel`}>
                {open ? "Close" : "Leave something"}
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("tw:peek"))}
            aria-label="Show the menu"
            className={`pointer-events-auto grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 ${glass}`}
          >
            <List aria-hidden className="h-5 w-5" />
          </button>
        </div>

        {notes.length ? (
          <ul
            aria-label="Messages from visitors"
            className={`absolute bottom-4 left-4 right-4 gap-3 overflow-x-auto pb-1 [scrollbar-width:none] md:bottom-6 md:left-auto md:right-6 md:top-24 md:w-64 md:flex-col md:overflow-y-auto md:overflow-x-hidden md:pb-0 ${open ? "hidden md:flex" : "flex"}`}
          >
            {notes.map((n) => (
              <li key={n.id} className={`w-64 shrink-0 rounded-2xl p-4 md:w-auto ${glass}`}>
                <p className="body-6 text-ink line-clamp-4">{n.text}</p>
                <p className="mt-2 caption-4 text-ink-soft">
                  {n.name}
                  {n.what ? ` · ${n.what}` : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : null}

        {open ? (
        <form
            id={`${id}-panel`}
            onSubmit={give}
            className="absolute inset-x-0 bottom-0 z-20 max-h-[82svh] overflow-y-auto rounded-t-3xl border border-white/60 bg-cream/85 p-5 shadow-[0_-20px_60px_rgba(58,34,69,0.25)] backdrop-blur-xl md:inset-x-auto md:bottom-6 md:left-6 md:top-6 md:max-h-none md:w-[440px] md:rounded-3xl md:p-6"
          >
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="float-right -mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft">
              <X aria-hidden className="h-5 w-5" />
            </button>
            <fieldset>
              <legend className="title-2 text-ink">What would you like to leave?</legend>
              {giftGroups.map((grp) => (
                <div key={grp.id} className="mt-5">
                  <p className="caption-3 uppercase tracking-wide text-muted">{grp.label}</p>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3">
                    {giftTypes
                      .filter((g) => g.group === grp.id)
                      .map((g) => (
                        <label
                          key={g.kind}
                          title={g.description}
                          className={`relative flex flex-col items-center rounded-2xl border p-3 text-center transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
                            g.premium ? "cursor-not-allowed border-line bg-paper/60" : kind === g.kind ? "cursor-pointer border-ink bg-paper" : "cursor-pointer border-line hover:bg-paper"
                          }`}
                        >
                          <input type="radio" name="kind" className="sr-only" disabled={g.premium} checked={kind === g.kind} onChange={() => setKind(g.kind)} />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/garden/${g.sprite}.webp`} alt="" loading="lazy" className={`h-16 w-16 object-contain ${g.premium ? "opacity-60" : ""}`} />
                          <span className="mt-2 title-4 text-ink">{g.label}</span>
                          {g.premium ? (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 caption-3 text-ink">
                              <Lock aria-hidden className="h-3 w-3" /> Coming soon
                            </span>
                          ) : null}
                        </label>
                      ))}
                  </div>
                </div>
              ))}
            </fieldset>
  
            {kind === "flower" ? (
              <fieldset className="mt-6">
                <legend className="title-3 text-ink">Which flower?</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {flowerVariants.map((f) => (
                    <label
                      key={f.id}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 body-5 transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
                        variant === f.id ? "border-ink bg-ink text-cream" : "border-line bg-surface text-ink hover:bg-sage-soft"
                      }`}
                    >
                      <input type="radio" name="variant" className="sr-only" checked={variant === f.id} onChange={() => setVariant(f.id)} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/garden/flower-${f.id}-3.webp`} alt="" className="h-6 w-6 object-contain" />
                      {f.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
  
            <div className="mt-6 grid gap-3">
              <input aria-label="Your name" required maxLength={GIFT_LIMITS.name} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
              <input aria-label="A short note, optional" maxLength={GIFT_LIMITS.note} placeholder="A short note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
            </div>
            <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
            {state === "done" || state === "error" ? (
              <p role={state === "error" ? "alert" : "status"} className={`mt-4 body-6 ${state === "error" ? "text-sage-deep" : "text-ink"}`}>
                {message}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="submit" className={primaryBtn} disabled={state === "busy" || !name.trim()}>
                {state === "busy" ? "One moment…" : "Leave it in the garden"}
              </button>
              <button type="button" className={quietBtn} onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {owner && list.length ? (
        <div className="mx-auto max-w-5xl px-6 pt-8">
            <details className="rounded-2xl border border-line bg-surface p-4">
              <summary className="cursor-pointer title-3 text-ink">Manage gifts ({list.length})</summary>
              <ul className="mt-4 divide-y divide-line">
                {list
                  .slice()
                  .reverse()
                  .map((g) => (
                    <li key={g.id} className={`flex items-center gap-3 py-2 ${g.hidden ? "opacity-60" : ""}`}>
                      <span className="body-6 text-ink">
                        {label(g)} from {g.giver_name}
                        {g.note ? `: ${g.note}` : ""}
                      </span>
                      <span className="ml-auto flex gap-1">
                        <button type="button" onClick={() => toggle(g)} aria-label={g.hidden ? "Show this gift" : "Hide this gift"} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sage-soft">
                          {g.hidden ? <Eye aria-hidden className="h-4 w-4" /> : <EyeSlash aria-hidden className="h-4 w-4" />}
                        </button>
                        <button type="button" onClick={() => remove(g)} aria-label="Remove this gift" className="grid h-9 w-9 place-items-center rounded-full hover:bg-sage-soft">
                          <Trash aria-hidden className="h-4 w-4" />
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
        </div>
      ) : null}
    </>
  );
}
