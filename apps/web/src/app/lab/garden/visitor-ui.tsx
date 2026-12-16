"use client";

import { useEffect, useRef, useState } from "react";
import { startGardenSound, type GardenSound } from "@/components/garden/garden-sound";
import type { Mood } from "@/components/garden3d/scene";
import { flowerVariants, giftGroups, gifts as giftCatalogue, type FlowerVariant, type GiftGroup, type GiftKind, type Season } from "@/content/gifts";

// What a visitor sees in the garden: the garden itself, almost all of the screen, with a few
// quiet glass controls over it. Leaving a gift opens a glass panel of categories; choosing one
// shows what is in it, then the gift is placed on the lawn with a tap.

type Choice = { kind: GiftKind; variant?: FlowerVariant };

const THUMB = (c: Choice) => `/garden3d/thumbs/${c.kind === "flower" ? `flower-${c.variant ?? "rose"}` : c.kind}.webp`;
const GROUP_THUMB: Record<GiftGroup, string> = { plant: "flower-rose", light: "candle", keepsake: "pawstone", toy: "ball", special: "statue" };
const GROUP_HINT: Record<GiftGroup, string> = {
  plant: "Six to plant",
  light: "Candle, tea light",
  keepsake: "Stones, a frame",
  toy: "Their favourites",
  special: "Bench, chime, statue",
};
// gifts that live in the sky or fly about have no still life to photograph, so they get a drawing
const DRAWN: Partial<Record<GiftKind, string>> = { butterflies: "butterfly", lantern: "lantern", rainbow: "rainbow" };

const MOODS: { id: Mood; label: string }[] = [
  { id: "golden", label: "Golden hour" },
  { id: "day", label: "Day" },
  { id: "dusk", label: "Dusk" },
  { id: "night", label: "Night" },
];
const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

const glass =
  "border border-[rgba(255,244,228,0.28)] bg-[rgba(48,34,26,0.28)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_18px_48px_rgba(20,10,4,0.28)] backdrop-blur-[22px] backdrop-saturate-150";
const serif = "font-[family-name:var(--font-display)]";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const labelOf = (c: Choice) => (c.kind === "flower" ? flowerVariants.find((v) => v.id === c.variant)?.label ?? "Flower" : giftCatalogue.find((g) => g.kind === c.kind)?.label ?? "");
const shortLabel = (c: Choice) => {
  const l = labelOf(c);
  return c.kind === "flower" ? `A ${l.toLowerCase()}` : l.charAt(0).toUpperCase() + l.slice(1);
};

export function VisitorUI(props: {
  name: string;
  giftCount: number;
  visitors: number;
  mood: Mood;
  setMood: (m: Mood) => void;
  season: Season;
  setSeason: (s: Season) => void;
  placing: Choice | null;
  onPlace: (c: Choice) => void;
  onCancelPlacing: () => void;
  onExplore: () => void;
  /** the owner's settings; the button is hidden when there are none */
  onCustomize?: () => void;
  /** bumped each time a gift lands, so the thank you can show */
  placed: { n: number; choice: Choice | null };
}) {
  const name = titleCase(props.name);
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<GiftGroup | "note">("plant");
  const [choice, setChoice] = useState<Choice>({ kind: "flower", variant: "rose" });
  const [pop, setPop] = useState<"time" | "season" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [sound, setSound] = useState(false);
  const snd = useRef<GardenSound | null>(null);

  // the thank you after a gift lands
  useEffect(() => {
    if (!props.placed.n || !props.placed.choice) return;
    setToast(`${shortLabel(props.placed.choice)}, from you. It will be here when ${name}'s family next visits.`);
    const t = setTimeout(() => setToast(null), 5200);
    return () => clearTimeout(t);
  }, [props.placed.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // ambient sound follows the light and the season once the visitor turns it on
  useEffect(() => {
    const light = props.mood === "golden" ? "day" : props.mood;
    if (sound && !snd.current) snd.current = startGardenSound(light, props.season);
    else if (!sound && snd.current) {
      snd.current.stop();
      snd.current = null;
    } else snd.current?.setScene(light, props.season);
  }, [sound, props.mood, props.season]);
  useEffect(() => () => snd.current?.stop(), []);

  const items: Choice[] =
    group === "plant"
      ? [...flowerVariants.map((v) => ({ kind: "flower" as GiftKind, variant: v.id })), { kind: "bouquet" }, { kind: "wreath" }]
      : group === "note"
        ? []
        : giftCatalogue.filter((g) => g.group === group).map((g) => ({ kind: g.kind }));
  const premium = (c: Choice) => giftCatalogue.find((g) => g.kind === c.kind)?.premium;

  const chooseGroup = (g: GiftGroup | "note") => {
    setGroup(g);
    if (g === "plant") setChoice({ kind: "flower", variant: "rose" });
    else if (g !== "note") setChoice({ kind: giftCatalogue.find((x) => x.group === g)!.kind });
  };

  return (
    <div className="pointer-events-none absolute inset-0 text-[#fffaf2]">
      {/* soft warm vignette so the type always has something calm behind it */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_55%,rgba(30,18,10,0.38)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[rgba(28,16,8,0.55)] to-transparent" />

      {/* top bar */}
      <div className="absolute inset-x-4 top-4 flex items-center justify-between sm:inset-x-8 sm:top-7">
        <div className={`flex items-center gap-2.5 text-2xl tracking-tight ${serif} [text-shadow:0_1px_3px_rgba(0,0,0,0.45),0_2px_18px_rgba(0,0,0,0.5)]`}>
          <Paw className="h-6 w-6 fill-[#fbe3c0]" />
          Talewood
        </div>
        <div className="pointer-events-auto relative flex gap-2.5">
          <IconBtn label="Time of day" on={pop === "time"} onClick={() => setPop(pop === "time" ? null : "time")}>
            <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </IconBtn>
          <IconBtn label="Season" on={pop === "season"} onClick={() => setPop(pop === "season" ? null : "season")}>
            <path d="M5 19c0-8 6-13 15-14-1 9-6 15-14 15M5 19l7-7" />
          </IconBtn>
          <IconBtn label={sound ? "Sound off" : "Sound on"} on={sound} onClick={() => setSound((s) => !s)}>
            <path d="M4 9h4l5-4v14l-5-4H4z" />
            {sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
          </IconBtn>
          <IconBtn
            label="Full screen"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}
          >
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </IconBtn>
          {pop ? (
            <div className={`absolute right-0 top-14 z-10 w-48 rounded-2xl p-2 ${glass}`}>
              {(pop === "time" ? MOODS.map((m) => ({ id: m.id, label: m.label })) : SEASONS.map((s) => ({ id: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))).map(
                (o) => {
                  const on = pop === "time" ? props.mood === o.id : props.season === o.id;
                  return (
                    <button
                      key={o.id}
                      onClick={() => {
                        if (pop === "time") props.setMood(o.id as Mood);
                        else props.setSeason(o.id as Season);
                        setPop(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-white/10 ${on ? "bg-[rgba(246,194,122,0.22)]" : ""}`}
                    >
                      {o.label}
                      {on ? <span className="h-1.5 w-1.5 rounded-full bg-[#f6c27a]" /> : null}
                    </button>
                  );
                },
              )}
            </div>
          ) : null}
        </div>
      </div>

      {props.visitors > 0 ? (
        <div className={`absolute left-1/2 top-[76px] flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full py-2 pl-2.5 pr-4 text-sm font-medium sm:top-8 ${glass}`}>
          <span className="flex">
            <i className="block h-5 w-5 rounded-full border-2 border-white/85 bg-[#e9a36a]" />
            {props.visitors > 1 ? <i className="-ml-1.5 block h-5 w-5 rounded-full border-2 border-white/85 bg-[#b98ab0]" /> : null}
          </span>
          {props.visitors === 1 ? `Someone else is here with ${name}` : `${props.visitors === 2 ? "Two" : props.visitors} others are here with ${name}`}
        </div>
      ) : null}

      {/* the memorial line */}
      <div className={`absolute bottom-[112px] left-5 max-w-[560px] transition-opacity duration-500 sm:bottom-11 sm:left-11 ${open && "max-sm:opacity-0"}`}>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.16em] opacity-85">In the garden of</p>
        <h1 className={`${serif} text-4xl italic leading-[1.05] tracking-tight [text-shadow:0_2px_24px_rgba(0,0,0,0.35)] sm:text-5xl`}>For our beloved {name}</h1>
        <p className={`${serif} mt-3 flex items-center gap-2.5 text-lg italic opacity-90 sm:text-xl`}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-none stroke-[#fbe3c0] stroke-[1.8]">
            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
          </svg>
          Forever loved, never forgotten.
        </p>
        <p className="mt-2 text-sm font-medium opacity-80">
          {props.giftCount} {props.giftCount === 1 ? "gift" : "gifts"} left in the garden
        </p>
      </div>

      {/* actions */}
      {!props.placing ? (
        <div className={`pointer-events-auto absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full p-1.5 sm:bottom-11 sm:left-auto sm:right-10 sm:translate-x-0 sm:gap-2 sm:p-2 ${glass}`}>
          <ActionBtn
            onClick={() => {
              setOpen(false);
              props.onExplore();
            }}
            icon={<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />}
          >
            Explore
          </ActionBtn>
          <ActionBtn primary onClick={() => setOpen((o) => !o)} icon={<path d="M3 8h18v4H3zM12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />}>
            Leave a gift
          </ActionBtn>
          {props.onCustomize ? (
            <ActionBtn onClick={props.onCustomize} icon={<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />}>
              <span className="max-sm:hidden">Customize</span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider max-sm:hidden">ONLY YOU</span>
            </ActionBtn>
          ) : null}
        </div>
      ) : (
        <div className={`pointer-events-auto absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full py-2 pl-5 pr-2 text-sm font-medium sm:bottom-11 ${glass}`}>
          <span>
            Tap the lawn to place {shortLabel(props.placing).replace(/^A /, "your ").toLowerCase()}
            <span className="opacity-70 max-sm:hidden"> · R to turn</span>
          </span>
          <button onClick={props.onCancelPlacing} className="h-9 rounded-full bg-white/15 px-4 font-semibold transition-colors hover:bg-white/25">
            Cancel
          </button>
        </div>
      )}

      {/* the gift panel */}
      {open && !props.placing ? (
        <div
          className={`pointer-events-auto absolute inset-x-0 bottom-0 flex max-h-[78vh] flex-col overflow-y-auto rounded-t-[28px] p-5 sm:inset-x-auto sm:bottom-auto sm:right-10 sm:top-24 sm:max-h-[calc(100vh-128px)] sm:w-[540px] sm:rounded-[28px] sm:p-6 ${glass} animate-[giftIn_420ms_cubic-bezier(0.22,1,0.36,1)]`}
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className={`${serif} flex items-center gap-3 text-3xl tracking-tight`}>
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-[#fbe3c0] stroke-[1.6]">
                  <path d="M12 7c-1.5-3-5-3-5 0 0 2.5 5 4 5 4s5-1.5 5-4c0-3-3.5-3-5 0zM12 11v10M12 15c-2-1-4-1-5 1M12 17c2-1 4-1 5 1" />
                </svg>
                Leave a gift
              </h2>
              <p className={`${serif} mt-1.5 text-[17px] italic opacity-90`}>Choose a little something to leave in {name}&apos;s garden.</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/30 bg-white/10 transition-colors hover:bg-white/20">
              <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-white stroke-2">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {giftGroups.map((g) => (
              <Card key={g.id} on={group === g.id} onClick={() => chooseGroup(g.id)} img={`/garden3d/thumbs/${GROUP_THUMB[g.id]}.webp`} title={g.label} sub={GROUP_HINT[g.id]} />
            ))}
            <Card on={group === "note"} onClick={() => chooseGroup("note")} title="A few words" sub="Leave a note">
              <svg viewBox="0 0 24 24" className="h-10 w-10 fill-none stroke-[#fbe3c0] stroke-[1.4]">
                <path d="M4 5h16v12H8l-4 3zM8 9h8M8 13h5" />
              </svg>
            </Card>
          </div>

          {group === "note" ? (
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] opacity-85">A few words for {name}</p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 280))}
                rows={4}
                placeholder={`I still think of you when…`}
                className={`${serif} mt-3 w-full resize-none rounded-2xl border border-white/25 bg-white/10 p-4 text-lg italic text-white placeholder:text-white/50 focus:border-[#f6c27a] focus:outline-none`}
              />
              <div className="mt-4 flex items-center justify-between border-t border-white/20 pt-4">
                <p className="text-sm opacity-80">{note.length}/280 · shown to the family first</p>
                <button
                  disabled={!note.trim()}
                  onClick={() => {
                    setNote("");
                    setOpen(false);
                    setToast(`Your words are with ${name}'s family.`);
                    setTimeout(() => setToast(null), 4200);
                  }}
                  className="h-12 rounded-full bg-[#f6c27a] px-6 font-semibold text-[#3a2245] shadow-[0_6px_20px_rgba(246,170,90,0.45)] transition-transform active:scale-[0.98] disabled:opacity-50"
                >
                  Leave your words
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-4 flex items-baseline justify-between">
                <p className="text-xs font-bold uppercase tracking-[0.14em] opacity-85">{group === "plant" ? "Choose a flower" : "Choose one"}</p>
                {group === "plant" ? <span className="text-xs opacity-70 max-sm:hidden">Planted as a bud, opens over seven days</span> : null}
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-x-2 gap-y-2.5 sm:gap-x-3">
                {items.map((c) => {
                  const on = choice.kind === c.kind && choice.variant === c.variant;
                  return (
                    <button key={c.kind + (c.variant ?? "")} onClick={() => setChoice(c)} className="group text-center text-xs font-semibold">
                      <span
                        className={`relative mx-auto mb-1.5 block h-14 w-14 overflow-hidden rounded-full border-2 bg-white/10 transition-all ${on ? "border-[#f6c27a] shadow-[0_0_0_4px_rgba(246,194,122,0.28)]" : "border-white/30 group-hover:border-white/60"}`}
                      >
                        {DRAWN[c.kind] ? (
                          <Drawn what={DRAWN[c.kind]!} />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={THUMB(c)} alt="" className="h-full w-full scale-[1.35] object-cover" />
                        )}
                      </span>
                      <span className="block leading-tight">{capital(labelOf(c).replace(/^(A|An) /, ""))}</span>
                      {premium(c) ? <span className="mt-0.5 block text-[10px] font-medium text-[#fbe3c0]">✦ Special</span> : null}
                    </button>
                  );
                })}
              </div>
              <div className="mt-auto flex items-center justify-between gap-4 border-t border-white/20 pt-4 max-sm:sticky max-sm:-bottom-5 max-sm:-mx-5 max-sm:mt-4 max-sm:bg-[rgba(48,34,26,0.85)] max-sm:px-5 max-sm:pb-5 max-sm:backdrop-blur-xl sm:mt-4">
                <p className="max-w-[240px] text-sm leading-snug opacity-85 max-sm:text-[13px]">
                  {shortLabel(choice)}, from you. It will be here when {name}&apos;s family next visits.
                </p>
                <button
                  onClick={() => {
                    setOpen(false);
                    props.onPlace(choice);
                  }}
                  className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-[#f6c27a] px-6 font-semibold text-[#3a2245] shadow-[0_6px_20px_rgba(246,170,90,0.45)] transition-transform hover:-translate-y-px active:scale-[0.98]"
                >
                  Place in garden
                  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-[1.8]">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {toast ? (
        <div className={`absolute left-1/2 top-[124px] max-w-[min(520px,90vw)] -translate-x-1/2 rounded-2xl px-5 py-3 text-center text-[15px] ${serif} italic sm:top-24 ${glass} animate-[giftIn_420ms_cubic-bezier(0.22,1,0.36,1)]`}>
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function IconBtn({ label, on, onClick, children }: { label: string; on?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${glass} ${on ? "!border-[rgba(246,194,122,0.6)] !bg-[rgba(246,194,122,0.32)]" : "hover:bg-[rgba(70,52,40,0.4)]"}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-[#fffaf2] stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]">
        {children}
      </svg>
    </button>
  );
}

function ActionBtn({ primary, onClick, icon, children }: { primary?: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[15px] font-semibold transition-all active:scale-[0.98] sm:h-12 sm:gap-2.5 sm:px-5 sm:text-base ${primary ? "bg-[#f6c27a] text-[#3a2245] shadow-[0_6px_20px_rgba(246,170,90,0.45)] hover:-translate-y-px" : "bg-white/[0.08] hover:bg-white/15"}`}
    >
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]">
        {icon}
      </svg>
      {children}
    </button>
  );
}

function Card({ on, onClick, img, title, sub, children }: { on: boolean; onClick: () => void; img?: string; title: string; sub: string; children?: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-[18px] border p-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-all ${on ? "border-[rgba(246,194,122,0.9)] bg-[rgba(246,194,122,0.22)] shadow-[0_0_0_3px_rgba(246,194,122,0.25)]" : "border-[rgba(255,244,228,0.22)] bg-white/10 hover:bg-white/[0.16]"}`}
    >
      <span className="relative grid h-[72px] place-items-center overflow-hidden rounded-xl bg-white/[0.08] sm:h-[84px]">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" className="h-full w-full scale-[1.25] object-cover" />
        ) : (
          children
        )}
        <span className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_0_28px_rgba(30,18,8,0.35)]" />
      </span>
      <span className="block px-1 pt-2 text-[13px] font-semibold leading-tight sm:text-sm">{title}</span>
      <span className="block px-1 pb-1 text-[11px] font-medium opacity-70 max-sm:hidden sm:text-xs">{sub}</span>
    </button>
  );
}

function Paw({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <ellipse cx="6" cy="9" rx="2.2" ry="2.8" />
      <ellipse cx="10.2" cy="5.6" rx="2.2" ry="2.8" />
      <ellipse cx="14.8" cy="5.6" rx="2.2" ry="2.8" />
      <ellipse cx="18.8" cy="9.2" rx="2.1" ry="2.7" />
      <path d="M12.4 11.2c-3.4 0-6.4 4.2-6.4 6.6 0 1.8 1.4 2.6 3 2.6 1.4 0 2.2-.8 3.4-.8s2 .8 3.4.8c1.6 0 3-.8 3-2.6 0-2.4-3-6.6-6.4-6.6z" />
    </svg>
  );
}

/** Small drawings for the gifts that float or fly. */
function Drawn({ what }: { what: string }) {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full bg-[linear-gradient(160deg,#6a7fa8,#d9a46e)]">
      {what === "butterfly" ? (
        <g transform="translate(32 33)">
          <path d="M0 0C-6-14-22-16-20-4-19 4-8 6 0 2" fill="#f2a541" stroke="#3a2214" strokeWidth="1.2" />
          <path d="M0 0C6-14 22-16 20-4 19 4 8 6 0 2" fill="#f2a541" stroke="#3a2214" strokeWidth="1.2" />
          <path d="M0 2C-5 6-14 14-10 18-6 20-2 12 0 6M0 2C5 6 14 14 10 18 6 20 2 12 0 6" fill="#e98a2a" stroke="#3a2214" strokeWidth="1.2" />
          <rect x="-1.2" y="-6" width="2.4" height="16" rx="1.2" fill="#2a1a10" />
        </g>
      ) : what === "lantern" ? (
        <g>
          <circle cx="32" cy="30" r="16" fill="#ffd27a" opacity="0.35" />
          <path d="M24 18h16l3 22H21z" fill="#f6c27a" stroke="#a0662a" strokeWidth="1.2" />
          <ellipse cx="32" cy="42" rx="4" ry="2" fill="#fff2c8" />
        </g>
      ) : (
        <g fill="none" strokeWidth="3.2" strokeLinecap="round">
          {["#e8545a", "#f09a3e", "#f2d14a", "#6cbf6a", "#5aa0e0", "#8a6ed0"].map((c, i) => (
            <path key={c} d={`M${10 + i * 2.6} 48a${22 - i * 2.6} ${22 - i * 2.6} 0 0 1 ${44 - i * 5.2} 0`} stroke={c} />
          ))}
        </g>
      )}
    </svg>
  );
}
