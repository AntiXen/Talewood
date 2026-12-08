"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowsLeftRight, ArrowUp, Eye, EyeSlash, List, Lock, Moon, Sun, SunHorizon, Trash, X } from "@phosphor-icons/react";
import { clampSpot, flowerVariants, GIFT_LIMITS, giftByKind, giftGroups, gifts as giftTypes, type GardenLayout, type GiftKind, type Season } from "@/content/gifts";
import { api } from "@/lib/client/api";
import { track } from "@/lib/analytics";
import { inputCls, primaryBtn, quietBtn } from "@/components/app/form";
import { GardenWorld, spriteFor, timeNow, type Ghost, type SceneGift, type TimeOfDay } from "./garden-world";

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
  layout,
  species,
  hero,
}: {
  memorialId: string;
  petName: string;
  centerpiece: string;
  season: Season;
  resting: boolean;
  canGive: boolean;
  owner: boolean;
  initial: Gift[];
  layout?: GardenLayout;
  species?: string | null;
  /** The memorial's own title, laid over the sky: a photo and a line with years and breed. */
  hero?: { photo?: string | null; line?: string | null };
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
  // choosing where the gift goes
  const [placing, setPlacing] = useState(false);
  const [toast, setToast] = useState(false);
  // the light follows the visitor's clock; they can also look at the garden by day, dusk or night
  const [light, setLight] = useState<TimeOfDay | null>(null);
  const [clock, setClock] = useState<TimeOfDay>("day");
  useEffect(() => setClock(timeNow()), []);
  // on phones the title card sits over the sky, so the tree starts lower
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const [spot, setSpot] = useState({ x: 0, z: 2 });
  const [turned, setTurned] = useState(false);
  const section = useRef<HTMLElement>(null);
  const honeypot = useRef("");
  const placeable = kind !== "butterflies" && kind !== "rainbow";
  const ghost = useMemo<Ghost | null>(() => {
    if (!placing) return null;
    const s = spriteFor({ kind, variant, created_at: new Date().toISOString() }, Date.now());
    return s ? { ...s, x: spot.x, z: spot.z, flip: turned } : null;
  }, [placing, kind, variant, spot, turned]);

  // while the panel or the placing bar is up, the page itself stays still
  useEffect(() => {
    if (!open && !placing) return;
    section.current?.scrollIntoView({ block: "start", behavior: "instant" });
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    window.dispatchEvent(new Event("tw:scroll-lock"));
    return () => {
      html.style.overflow = prev;
      window.dispatchEvent(new Event("tw:scroll-unlock"));
    };
  }, [open, placing]);

  const nudge = useCallback((dx: number, dz: number) => {
    setSpot((p) => clampSpot(p.x + dx, p.z + dz) ?? p);
  }, []);
  useEffect(() => {
    if (!placing) return;
    const onKey = (e: KeyboardEvent) => {
      const m: Record<string, [number, number]> = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] };
      if (m[e.key]) {
        e.preventDefault();
        nudge(...m[e.key]);
      } else if (e.key === "Escape") setPlacing(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placing, nudge]);
  const pick = useCallback((x: number, z: number) => setSpot({ x, z }), []);
  const visible = list.filter((g) => !g.hidden);
  const counts = {} as Record<string, number>;
  for (const g of visible) {
    const k = g.kind === "flower" ? "flower" : giftByKind(g.kind)?.light ? "light" : "other";
    counts[k] = (counts[k] ?? 0) + 1;
  }

  function next(e: React.FormEvent) {
    e.preventDefault();
    honeypot.current = (e.target as HTMLFormElement).website?.value ?? "";
    if (!placeable) return send(null);
    // start somewhere open in front of the resting place
    setSpot({ x: Math.round((Math.random() * 3 - 1.5) * 4) / 4, z: 2 });
    setTurned(false);
    setOpen(false);
    setPlacing(true);
  }

  async function send(where: { x: number; z: number } | null) {
    setState("busy");
    try {
      const r = await api<{ gift: Gift }>(`/api/memorials/${memorialId}/gifts`, {
        method: "POST",
        json: {
          kind,
          variant: kind === "flower" ? variant : undefined,
          name,
          note: note || undefined,
          website: honeypot.current,
          ...(where ? { x: where.x, z: where.z, flip: turned } : {}),
        },
      });
      setList((cur) => [...cur, r.gift]);
      setNewest(r.gift.id);
      setMessage(thanks(kind, kind === "flower" ? variant : null));
      setState("done");
      setNote("");
      setPlacing(false);
      setOpen(false);
      setToast(true);
      window.setTimeout(() => setToast(false), 6000);
      track("cta_click", { action: `gift_${kind}` });
    } catch (err) {
      setMessage((err as Error).message);
      setState("error");
      setPlacing(false);
      setOpen(true);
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
      <section ref={section} aria-labelledby={`${id}-title`} data-immersive className="relative h-[100svh] min-h-[560px] w-full overflow-hidden">
        <GardenWorld
          gifts={visible}
          season={season}
          petName={petName}
          centerpiece={centerpiece}
          layout={layout}
          resting={resting}
          highlightId={newest}
          ghost={ghost}
          species={species}
          light={light ?? clock}
          topPad={wide ? 0.07 : 0.3}
          onPick={placing ? pick : undefined}
        />

        {!placing && !open ? (
          <div role="radiogroup" aria-label="Light in the garden" className={`absolute bottom-4 left-4 z-10 hidden gap-1 rounded-full p-1 md:flex ${glass}`}>
            {(
              [
                ["day", Sun, "Day"],
                ["dusk", SunHorizon, "Dusk"],
                ["night", Moon, "Night"],
              ] as const
            ).map(([v, Icon, lab]) => {
              const on = (light ?? clock) === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setLight(v === clock ? null : v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 body-5 transition-colors duration-300 ${on ? "bg-ink text-cream" : "text-ink hover:bg-white/50"}`}
                >
                  <Icon aria-hidden className="h-4 w-4" weight={on ? "fill" : "regular"} />
                  {lab}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 md:p-6">
          <div className={`pointer-events-auto max-w-[17rem] rounded-3xl p-4 md:max-w-sm md:p-5 ${glass} ${placing ? "invisible" : ""}`}>
            <div className="flex items-center gap-3 md:gap-4">
              {hero?.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={hero.photo} alt={petName} className="h-12 w-12 shrink-0 rounded-[45%] border-2 border-cream object-cover shadow-[0_8px_20px_rgba(58,34,69,0.2)] md:h-20 md:w-20" />
              ) : null}
              <div className="min-w-0">
                <p className="caption-4 uppercase tracking-[0.2em] text-ink-soft">In loving memory</p>
                <h1 id={`${id}-title`} className="font-[family-name:var(--font-display)] text-3xl font-medium leading-tight text-ink md:display-4">
                  {petName}
                </h1>
                {hero?.line ? <p className="caption-2 text-ink-soft md:body-5">{hero.line}</p> : null}
              </div>
            </div>
            <p className="mt-3 caption-2 text-ink-soft">
              {summary.length ? `${summary.join(", ")} from people who visited.` : `Be the first to leave something for ${petName}.`}
            </p>
            <div className="mt-2 flex gap-1 md:hidden">
              {(
                [
                  ["day", Sun, "Day"],
                  ["dusk", SunHorizon, "Dusk"],
                  ["night", Moon, "Night"],
                ] as const
              ).map(([v, Icon, lab]) => {
                const on = (light ?? clock) === v;
                return (
                  <button key={v} type="button" aria-pressed={on} aria-label={lab} onClick={() => setLight(v === clock ? null : v)} className={`grid h-8 w-8 place-items-center rounded-full ${on ? "bg-ink text-cream" : "text-ink"}`}>
                    <Icon aria-hidden className="h-4 w-4" weight={on ? "fill" : "regular"} />
                  </button>
                );
              })}
            </div>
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

        {placing ? (
          <div className={`absolute inset-x-3 top-3 z-20 mx-auto max-w-xl rounded-3xl p-4 md:top-6 ${glass} bg-cream/75`}>
            <p className="title-4 text-ink">Tap or drag on the garden to choose its place.</p>
            <p className="caption-2 text-ink-soft">The arrows move it a little at a time. Turn makes it face the other way.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="flex gap-1">
                {(
                  [
                    [ArrowLeft, "Move left", -0.25, 0],
                    [ArrowUp, "Move further back", 0, -0.25],
                    [ArrowDown, "Move closer", 0, 0.25],
                    [ArrowRight, "Move right", 0.25, 0],
                  ] as const
                ).map(([Icon, lab, dx, dz]) => (
                  <button key={lab} type="button" onClick={() => nudge(dx, dz)} aria-label={lab} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink transition-transform duration-300 hover:bg-sage-soft active:scale-95">
                    <Icon aria-hidden className="h-4 w-4" />
                  </button>
                ))}
                <button type="button" onClick={() => setTurned((v) => !v)} aria-pressed={turned} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 body-5 text-ink hover:bg-sage-soft active:scale-95">
                  <ArrowsLeftRight aria-hidden className="h-4 w-4" /> Turn
                </button>
              </div>
              <div className="ml-auto flex gap-2">
                <button type="button" className={quietBtn} onClick={() => { setPlacing(false); setOpen(true); }}>
                  Back
                </button>
                <button type="button" className={primaryBtn} disabled={state === "busy"} onClick={() => send(spot)}>
                  {state === "busy" ? "One moment…" : "Leave it here"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {toast ? (
          <p role="status" className={`absolute left-1/2 top-4 z-20 w-[min(26rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl px-4 py-3 text-center body-5 text-ink md:top-6 ${glass} bg-cream/80`}>
            {message}
          </p>
        ) : null}

        {notes.length && !placing ? (
          <ul
            aria-label="Messages from visitors"
            className={`absolute bottom-4 left-4 right-4 gap-3 overflow-x-auto pb-1 [scrollbar-width:none] md:bottom-6 md:left-auto md:right-6 md:top-24 md:w-64 md:flex-col md:overflow-y-auto md:overflow-x-hidden md:pb-0 ${open ? "hidden md:flex" : "flex"}`}
          >
            {notes.map((n) => (
              <li key={n.id} className={`w-56 shrink-0 rounded-2xl p-3 md:w-auto md:p-4 ${glass}`}>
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
            onSubmit={next}
          data-lenis-prevent
            className="absolute inset-x-0 bottom-0 z-20 max-h-[82svh] overflow-y-auto overscroll-contain rounded-t-3xl border border-white/60 bg-cream/85 p-5 shadow-[0_-20px_60px_rgba(58,34,69,0.25)] backdrop-blur-xl md:inset-x-auto md:bottom-6 md:left-6 md:top-6 md:max-h-none md:w-[440px] md:rounded-3xl md:p-6"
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
                {state === "busy" ? "One moment…" : placeable ? "Next: choose a spot" : "Leave it in the garden"}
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
