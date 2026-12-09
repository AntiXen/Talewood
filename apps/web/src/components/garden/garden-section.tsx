"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowsLeftRight, ArrowUp, Eye, EyeSlash, Flame, Flower, Gift, List, Lock, Moon, PawPrint, SpeakerHigh, SpeakerSlash, Sun, SunHorizon, Trash, Users, X } from "@phosphor-icons/react";
import Link from "next/link";
import { gardenSrc } from "./asset";
import { clampSpot, flowerVariants, GIFT_LIMITS, giftByKind, giftGroups, gifts as giftTypes, type GardenLayout, type GiftKind, type Season } from "@/content/gifts";
import { api } from "@/lib/client/api";
import { track } from "@/lib/analytics";
import { inputCls, primaryBtn, quietBtn } from "@/components/app/form";
import { GardenWorld, spriteFor, timeNow, type Ghost, type Occasion, type SceneGift, type TimeOfDay } from "./garden-world";
import { startGardenSound, type GardenSound } from "./garden-sound";

type Gift = SceneGift & { hidden: number };

const thanks = (kind: GiftKind, variant: string | null) =>
  kind === "flower"
    ? `Thank you. Your ${flowerVariants.find((f) => f.id === variant)?.label.toLowerCase() ?? "flower"} is planted. It will grow and open over the next seven days.`
    : kind === "porchlight"
      ? "Thank you. Your porchlight is on."
      : kind === "candle" || kind === "tealight"
        ? "Thank you. Your light is lit."
        : "Thank you. It is in the garden now.";

/** "3 days ago", short and calm. */
function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (!Number.isFinite(s) || s < 60) return "just now";
  const m = s / 60, h = m / 60, d = h / 24;
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (h < 24) return `${Math.floor(h)} h ago`;
  if (d < 30) return `${Math.floor(d)} ${Math.floor(d) === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** "planted a daisy", "left a tea light": what someone did, for the message list. */
const deed = (g: { kind: string; variant: string | null }) =>
  g.kind === "flower"
    ? `Planted a ${(flowerVariants.find((f) => f.id === g.variant)?.label ?? "flower").toLowerCase()}`
    : `Left ${(giftByKind(g.kind)?.label ?? "a gift").replace(/^A /, "a ").replace(/^Leave a /, "a ")}`;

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
  birthDate = null,
  passedDate = null,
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
  /** Dates as the family entered them (YYYY-MM-DD); on the day itself the garden marks the occasion. */
  birthDate?: string | null;
  passedDate?: string | null;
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
  const [drawer, setDrawer] = useState(false);
  // DEMO ONLY (remove after review): ?demo=1 adds controls to preview seasons, light and growth
  const [demo, setDemo] = useState(false);
  const [demoSeason, setDemoSeason] = useState<Season | null>(null);
  const [demoDays, setDemoDays] = useState(0);
  const [demoReplant, setDemoReplant] = useState(false);
  const [demoNow] = useState(() => new Date().toISOString());
  const [demoOccasion, setDemoOccasion] = useState<Occasion | "none" | null>(null);
  useEffect(() => setDemo(new URLSearchParams(window.location.search).get("demo") === "1"), []);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);
  // the light follows the visitor's clock; they can also look at the garden by day, dusk or night
  const [light, setLight] = useState<TimeOfDay | null>(null);
  const [clock, setClock] = useState<TimeOfDay>("day");
  useEffect(() => setClock(timeNow()), []);
  // the birthday or the anniversary of their passing, by the visitor's own calendar
  const [today, setToday] = useState<{ occasion: Occasion | null; years: number }>({ occasion: null, years: 0 });
  useEffect(() => {
    const d = new Date();
    const md = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const hit = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso.slice(5) === md ? d.getFullYear() - Number(iso.slice(0, 4)) : null);
    const b = hit(birthDate), a = hit(passedDate);
    if (b !== null && b > 0) setToday({ occasion: "birthday", years: b });
    else if (a !== null && a > 0) setToday({ occasion: "anniversary", years: a });
  }, [birthDate, passedDate]);
  const occasion: Occasion | null = demoOccasion === "none" ? null : (demoOccasion ?? today.occasion);
  const occasionYears = today.years || Math.max(1, new Date().getFullYear() - Number((occasion === "birthday" ? birthDate : passedDate)?.slice(0, 4) ?? new Date().getFullYear()));
  const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

  // who else is here: the page says hello every 20 seconds with a random id that is not tied to anyone
  const [others, setOthers] = useState(0);
  useEffect(() => {
    if (!canGive) return;
    let sid = "";
    try {
      sid = sessionStorage.getItem("tw:sid") ?? "";
      if (!sid) sessionStorage.setItem("tw:sid", (sid = crypto.randomUUID().replace(/-/g, "")));
    } catch {
      sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
    const url = `/api/memorials/${memorialId}/presence`;
    let stop = false;
    const ping = async () => {
      if (stop || document.hidden) return;
      try {
        const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sid }) });
        if (r.ok) setOthers(((await r.json()) as { others?: number }).others ?? 0);
      } catch {
        /* offline: keep the last count */
      }
    };
    void ping();
    const iv = window.setInterval(ping, 20000);
    const onVis = () => !document.hidden && void ping();
    const leave = () => {
      try {
        void fetch(url, { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ sid, leaving: true }) });
      } catch {}
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", leave);
    return () => {
      stop = true;
      window.clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", leave);
    };
  }, [memorialId, canGive]);

  // sound is off until the visitor turns it on; the choice is remembered on this device
  const [soundOn, setSoundOn] = useState(false);
  const soundRef = useRef<GardenSound | null>(null);
  const sceneRef = useRef<{ light: TimeOfDay; season: Season }>({ light: "day", season });
  sceneRef.current = { light: light ?? clock, season: demoSeason ?? season };
  useEffect(() => {
    soundRef.current?.setScene(light ?? clock, demoSeason ?? season);
  }, [light, clock, demoSeason, season]);
  const setSound = useCallback((on: boolean) => {
    setSoundOn(on);
    try {
      localStorage.setItem("tw:sound", on ? "1" : "0");
    } catch {}
    if (on && !soundRef.current) soundRef.current = startGardenSound(sceneRef.current.light, sceneRef.current.season);
    if (!on && soundRef.current) {
      soundRef.current.stop();
      soundRef.current = null;
    }
  }, []);
  useEffect(() => {
    let wanted = false;
    try {
      wanted = localStorage.getItem("tw:sound") === "1";
    } catch {}
    if (!wanted) return;
    setSoundOn(true);
    // browsers only allow sound after the visitor touches the page
    const go = () => {
      if (!soundRef.current) soundRef.current = startGardenSound(sceneRef.current.light, sceneRef.current.season);
    };
    window.addEventListener("pointerdown", go, { once: true });
    window.addEventListener("keydown", go, { once: true });
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, []);
  useEffect(() => () => soundRef.current?.stop(), []);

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
    if (!open && !placing && !drawer) return;
    section.current?.scrollIntoView({ block: "start", behavior: "instant" });
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    window.dispatchEvent(new Event("tw:scroll-lock"));
    return () => {
      html.style.overflow = prev;
      window.dispatchEvent(new Event("tw:scroll-unlock"));
    };
  }, [open, placing, drawer]);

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
  const visible = useMemo(() => list.filter((g) => !g.hidden), [list]);
  const shown = useMemo(
    () => (demoReplant ? visible.map((g) => (g.kind === "flower" ? { ...g, created_at: demoNow } : g)) : visible),
    [demoReplant, visible, demoNow],
  );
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

  const notes = [
    ...visible.filter((g) => g.note).map((g) => ({ id: g.id, name: g.giver_name, text: g.note as string, at: g.created_at, what: deed(g) })),
    ...messages.map((m) => ({ id: m.id, name: m.name, text: m.message, at: m.created_at, what: "" })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 24);
  const glass = "border border-white/50 bg-cream/50 shadow-[0_10px_30px_rgba(58,34,69,0.14)] backdrop-blur-md";

  return (
    <>
      <section ref={section} aria-labelledby={`${id}-title`} data-immersive className="relative h-[100svh] min-h-[560px] w-full overflow-hidden">
        <GardenWorld
          gifts={shown}
          season={demoSeason ?? season}
          daysAhead={demoDays}
          petName={petName}
          centerpiece={centerpiece}
          layout={layout}
          resting={resting}
          highlightId={newest}
          ghost={ghost}
          light={light ?? clock}
          occasion={occasion}
          visitors={others}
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
          <div className={`pointer-events-auto w-[min(19rem,calc(100vw-5.5rem))] rounded-3xl p-3 md:w-80 md:p-4 ${glass} ${placing ? "invisible" : ""}`}>
            <div className="flex items-center gap-3">
              {hero?.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={hero.photo} alt={petName} className="h-14 w-14 shrink-0 rounded-full border-2 border-cream object-cover shadow-[0_6px_16px_rgba(58,34,69,0.2)]" />
              ) : (
                <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-cream bg-sage-soft text-ink">
                  <PawPrint className="h-6 w-6" weight="fill" />
                </span>
              )}
              <div className="min-w-0">
                <p className="caption-4 text-ink-soft">In loving memory of</p>
                <h1 id={`${id}-title`} className="truncate font-[family-name:var(--font-display)] text-2xl font-medium leading-tight text-ink md:text-3xl">
                  {petName}
                </h1>
                {hero?.line ? <p className="truncate caption-5 text-ink-soft">{hero.line}</p> : null}
              </div>
            </div>
            {occasion ? (
              <p className="mt-3 rounded-2xl bg-white/60 px-3 py-2 caption-1 text-ink">
                {occasion === "birthday"
                  ? `Today would have been ${petName}'s ${ordinal(occasionYears)} birthday.`
                  : `${occasionYears === 1 ? "One year" : `${occasionYears} years`} today since ${petName} passed. Light a candle if you like.`}
              </p>
            ) : null}
            <ul aria-label="Left in the garden" className="mt-3 flex flex-wrap gap-1.5">
              {(
                [
                  [Flower, counts.flower ?? 0, "flowers"],
                  [Flame, counts.light ?? 0, "lights"],
                  [Gift, counts.other ?? 0, "keepsakes"],
                ] as const
              ).map(([Icon, n, lab]) => (
                <li key={lab} className="inline-flex items-center gap-1 rounded-full bg-white/55 px-2.5 py-1 caption-4 text-ink" title={`${n} ${lab}`}>
                  <Icon aria-hidden className="h-3.5 w-3.5" weight="fill" />
                  {n}
                  <span className="sr-only"> {lab}</span>
                </li>
              ))}
              {others ? (
                <li className="inline-flex items-center gap-1 rounded-full bg-white/55 px-2.5 py-1 caption-4 text-ink">
                  <Users aria-hidden className="h-3.5 w-3.5" weight="fill" />
                  {others === 1 ? "1 other person is here" : `${others} others are here`}
                </li>
              ) : null}
            </ul>
            <div className="mt-3 flex items-center gap-2">
              {canGive && !resting ? (
                <button type="button" className={`${primaryBtn} flex-1`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={`${id}-panel`}>
                  <Gift aria-hidden className="h-4 w-4" weight="fill" /> {open ? "Close" : "Leave a gift"}
                </button>
              ) : null}
              <div className="flex rounded-full bg-white/55 p-0.5 md:hidden">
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
            </div>
          </div>
          <div className="pointer-events-auto flex shrink-0 flex-col gap-2">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label={`Messages and menu${notes.length ? `, ${notes.length} messages` : ""}`}
            aria-expanded={drawer}
            className={`pointer-events-auto relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 ${glass}`}
          >
            <List aria-hidden className="h-5 w-5" />
            {notes.length ? (
              <span aria-hidden className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 caption-3 text-cream">
                {notes.length > 99 ? "99+" : notes.length}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setSound(!soundOn)}
            aria-pressed={soundOn}
            aria-label={soundOn ? "Turn the garden sound off" : "Turn on the garden sound: wind, birds and crickets"}
            title={soundOn ? "Sound on" : "Sound off"}
            className={`relative grid h-11 w-11 place-items-center rounded-full text-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 ${glass}`}
          >
            {soundOn ? <SpeakerHigh aria-hidden className="h-5 w-5" /> : <SpeakerSlash aria-hidden className="h-5 w-5" />}
          </button>
          </div>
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

        {demo && !placing && !open && !drawer ? (
          <div className={`absolute bottom-4 left-1/2 z-20 w-[min(34rem,calc(100%-2rem))] -translate-x-1/2 rounded-3xl p-3 md:bottom-auto md:top-6 md:w-[30rem] ${glass} bg-cream/80`}>
            <p className="caption-3 uppercase tracking-wide text-ink-soft">Demo preview · not shown to visitors</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(["spring", "summer", "autumn", "winter"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={(demoSeason ?? season) === v}
                  onClick={() => setDemoSeason(v)}
                  className={`h-8 rounded-full px-3 body-5 capitalize ${(demoSeason ?? season) === v ? "bg-ink text-cream" : "bg-white/60 text-ink hover:bg-white"}`}
                >
                  {v}
                </button>
              ))}
              <span className="mx-1 h-5 w-px bg-line" aria-hidden />
              {(["day", "dusk", "night"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={(light ?? clock) === v}
                  onClick={() => setLight(v)}
                  className={`h-8 rounded-full px-3 body-5 capitalize ${(light ?? clock) === v ? "bg-ink text-cream" : "bg-white/60 text-ink hover:bg-white"}`}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["none", "Ordinary day"],
                  ["birthday", "Birthday"],
                  ["anniversary", "Anniversary"],
                ] as const
              ).map(([v, lab]) => {
                const on = (occasion ?? "none") === v;
                return (
                  <button key={v} type="button" aria-pressed={on} onClick={() => setDemoOccasion(v)} className={`h-8 rounded-full px-3 body-5 ${on ? "bg-ink text-cream" : "bg-white/60 text-ink hover:bg-white"}`}>
                    {lab}
                  </button>
                );
              })}
            </div>
            <label className="mt-3 flex items-center gap-3 body-5 text-ink">
              <span className="shrink-0">Flowers {demoDays === 0 ? "today" : `in ${demoDays} ${demoDays === 1 ? "day" : "days"}`}</span>
              <input type="range" min={0} max={10} step={1} value={demoDays} onChange={(e) => setDemoDays(Number(e.target.value))} className="w-full accent-[var(--color-ink)]" />
            </label>
            <label className="mt-2 flex items-center gap-2 body-5 text-ink">
              <input type="checkbox" checked={demoReplant} onChange={(e) => setDemoReplant(e.target.checked)} className="h-4 w-4 accent-[var(--color-ink)]" />
              Pretend every flower was planted today
            </label>
            <p className="mt-1 caption-5 text-muted">Flowers open over 7 days: a bud on day 0, more blooms by days 1, 3 and 7. Older flowers are already grown, so tick the box to watch them all grow.</p>
          </div>
        ) : null}

        {toast ? (
          <p role="status" className={`absolute left-1/2 top-4 z-20 w-[min(26rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl px-4 py-3 text-center body-5 text-ink md:top-6 ${glass} bg-cream/80`}>
            {message}
          </p>
        ) : null}

        {drawer ? (
          <div className="absolute inset-0 z-30 bg-ink/10" onClick={() => setDrawer(false)}>
            <aside
              data-lenis-prevent
              role="dialog"
              aria-label={`Messages for ${petName}`}
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 right-3 top-3 flex w-[min(23rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-3xl border border-white/60 bg-cream/90 shadow-[0_20px_60px_rgba(58,34,69,0.28)] backdrop-blur-xl md:bottom-6 md:right-6 md:top-6"
            >
              <div className="flex items-center justify-between gap-3 border-b border-line/60 px-5 py-4">
                <div>
                  <p className="title-3 text-ink">Messages</p>
                  <p className="caption-5 text-ink-soft">
                    {notes.length ? `${notes.length} ${notes.length === 1 ? "person has" : "people have"} written to ${petName}` : `No messages for ${petName} yet`}
                  </p>
                </div>
                <button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft">
                  <X aria-hidden className="h-5 w-5" />
                </button>
              </div>
              <ul className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
                {notes.length ? (
                  notes.map((n) => (
                    <li key={n.id} className="flex gap-3">
                      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage-soft title-4 text-ink">
                        {n.name.trim().charAt(0).toUpperCase() || "?"}
                      </span>
                      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white/75 px-3.5 py-2.5 shadow-[0_2px_8px_rgba(58,34,69,0.06)]">
                        <p className="flex items-baseline justify-between gap-2">
                          <span className="truncate title-4 text-ink">{n.name}</span>
                          <span className="shrink-0 caption-5 text-muted">{ago(n.at)}</span>
                        </p>
                        {n.what ? <p className="caption-4 text-ink-soft">{n.what}</p> : null}
                        <p className="mt-1 body-6 text-ink">{n.text}</p>
                      </div>
                    </li>
                  ))
                ) : (
                  <li className="px-2 py-8 text-center body-6 text-ink-soft">When people leave a gift with a note, or sign the guestbook, their words appear here.</li>
                )}
              </ul>
              <nav aria-label="Site" className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line/60 px-5 py-3 caption-2">
                <Link href="/" className="text-ink-soft hover:text-ink">Talewood home</Link>
                <a
                  href="#guestbook"
                  onClick={(e) => {
                    e.preventDefault();
                    setDrawer(false);
                    window.setTimeout(() => document.getElementById("guestbook")?.scrollIntoView({ behavior: "smooth" }), 60);
                  }}
                  className="text-ink-soft hover:text-ink"
                >
                  Sign the guestbook
                </a>
                <a
                  href="#keepsakes"
                  onClick={(e) => {
                    e.preventDefault();
                    setDrawer(false);
                    window.setTimeout(() => document.getElementById("keepsakes")?.scrollIntoView({ behavior: "smooth" }), 60);
                  }}
                  className="text-ink-soft hover:text-ink"
                >
                  Story and film
                </a>
                <Link href="/create" className="text-ink-soft hover:text-ink">Create a memorial</Link>
              </nav>
            </aside>
          </div>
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
                          <img src={gardenSrc(g.sprite)} alt="" loading="lazy" className={`h-16 w-16 object-contain ${g.premium ? "opacity-60" : ""}`} />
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
                      <img src={gardenSrc(`flower-${f.id}-3`)} alt="" className="h-6 w-6 object-contain" />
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
