"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Microphone, Star, Stop, Trash, UploadSimple, Waveform } from "@phosphor-icons/react";
import { memoryQuestions, species, type Answers } from "@/content/questions";
import { centerpieces, CENTERPIECE_BOUNDS, parseLayout, seasonFor, type Facing, type GardenLayout } from "@/content/gifts";
import gardenManifest from "@/components/garden/manifest.json";
import { gardenSrc } from "@/components/garden/asset";
import { GardenWorld } from "@/components/garden/garden-world";
import { api, mediaUrl } from "@/lib/client/api";
import { preparePhoto } from "@/lib/client/image";
import { track } from "@/lib/analytics";
import { inputCls, Label, primaryBtn, quietBtn } from "@/components/app/form";
import { LoginForm } from "@/app/login/login-form";

export type BuilderMemorial = {
  id: string;
  slug: string;
  status: "draft" | "published";
  visibility: "public" | "private";
  pet_name: string;
  species: string | null;
  breed: string | null;
  birth_date: string | null;
  passed_date: string | null;
  hemisphere: string;
  answers: Answers;
  hero_media_id: string | null;
  step: number;
  garden_theme: string;
  garden_centerpiece: string;
  garden_layout: string;
};
export type BuilderMedia = { id: string; kind: "photo" | "voice" | "sound"; storage_key: string; width: number | null; height: number | null };

const STEPS = ["About them", "Your memories", "Photos and sounds", "Share"];
type SaveState = "idle" | "saving" | "saved" | "error";

/** Debounced autosave of a partial patch. Fields are merged until the timer fires. */
function useAutosave(id: string, onSaved: (m: BuilderMemorial) => void) {
  const pending = useRef<Record<string, unknown>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<SaveState>("idle");

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    setState("saving");
    try {
      const r = await api<{ memorial: BuilderMemorial }>(`/api/memorials/${id}`, { method: "PATCH", json: patch });
      onSaved(r.memorial);
      setState("saved");
    } catch {
      pending.current = { ...patch, ...pending.current };
      setState("error");
    }
  }, [id, onSaved]);

  const queue = useCallback(
    (patch: Record<string, unknown>) => {
      const answers = patch.answers ? { ...((pending.current.answers as object) ?? {}), ...(patch.answers as object) } : pending.current.answers;
      pending.current = { ...pending.current, ...patch, ...(answers ? { answers } : {}) };
      setState("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush],
  );

  useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [flush]);

  return { queue, flush, state };
}

export function Builder({ initial, initialMedia, signedIn }: { initial: BuilderMemorial; initialMedia: BuilderMedia[]; signedIn: boolean }) {
  const router = useRouter();
  const [m, setM] = useState(initial);
  const [media, setMedia] = useState(initialMedia);
  const [step, setStep] = useState(Math.min(Math.max(initial.step, 1), 4));
  const onSaved = useCallback((saved: BuilderMemorial) => setM((cur) => ({ ...cur, ...saved, answers: { ...saved.answers, ...cur.answers } })), []);
  const { queue, flush, state } = useAutosave(m.id, onSaved);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const field = (patch: Partial<BuilderMemorial> & Record<string, unknown>, apiPatch: Record<string, unknown>) => {
    setM((cur) => ({ ...cur, ...patch }));
    queue(apiPatch);
  };

  async function go(n: number) {
    await flush();
    setStep(n);
    queue({ step: n });
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => headingRef.current?.focus(), 400);
  }

  const name = m.pet_name || "them";

  return (
    <div>
      {/* progress */}
      <nav aria-label="Memorial steps" className="flex flex-wrap items-center gap-2">
        {STEPS.map((s, i) => {
          const n = i + 1;
          const current = n === step;
          return (
            <button
              key={s}
              type="button"
              onClick={() => go(n)}
              aria-current={current ? "step" : undefined}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 caption-1 transition-colors duration-300 ${
                current ? "bg-ink text-cream" : n < step ? "bg-sage-soft text-ink" : "bg-surface text-muted hover:bg-sage-soft"
              }`}
            >
              <span className={`grid h-5 w-5 place-items-center rounded-full caption-3 ${current ? "bg-cream/20" : "bg-ink/5"}`}>
                {n < step ? <Check aria-hidden className="h-3 w-3" weight="bold" /> : n}
              </span>
              {s}
            </button>
          );
        })}
        <span className="ml-auto caption-2 text-muted" role="status" aria-live="polite">
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Not saved yet. We will try again." : ""}
        </span>
      </nav>

      <div className="mt-10">
        {step === 1 ? (
          <section aria-labelledby="step-title">
            <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display-5 text-ink outline-none md:display-4">
              About {name}
            </h1>
            <p className="mt-3 body-3 text-muted">Only their name is needed. Everything else can wait.</p>

            <div className="mt-10 grid gap-8">
              <div className="space-y-3">
                <Label htmlFor="name">Their name</Label>
                <input id="name" className={inputCls} maxLength={60} value={m.pet_name} onChange={(e) => field({ pet_name: e.target.value }, { petName: e.target.value })} />
              </div>
              <fieldset>
                <legend className="title-3 text-ink">They were a</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {species.map((s) => (
                    <label
                      key={s.id}
                      className={`cursor-pointer rounded-full border px-4 py-2 body-5 transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
                        m.species === s.id ? "border-ink bg-ink text-cream" : "border-line bg-surface text-ink hover:bg-sage-soft"
                      }`}
                    >
                      <input type="radio" name="species" className="sr-only" checked={m.species === s.id} onChange={() => field({ species: s.id }, { species: s.id })} />
                      {s.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-3">
                <Label htmlFor="breed" hint="Optional. A breed, a mix, or just a description.">
                  Breed or kind
                </Label>
                <input id="breed" className={inputCls} maxLength={80} value={m.breed ?? ""} onChange={(e) => field({ breed: e.target.value }, { breed: e.target.value })} />
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="space-y-3">
                  <Label htmlFor="born" hint="Optional. A guess is fine.">
                    Born
                  </Label>
                  <input id="born" type="date" className={inputCls} value={m.birth_date ?? ""} max={m.passed_date ?? undefined} onChange={(e) => field({ birth_date: e.target.value }, { birthDate: e.target.value })} />
                </div>
                <div className="space-y-3">
                  <Label htmlFor="passed" hint="Optional.">
                    Passed
                  </Label>
                  <input id="passed" type="date" className={inputCls} value={m.passed_date ?? ""} min={m.birth_date ?? undefined} onChange={(e) => field({ passed_date: e.target.value }, { passedDate: e.target.value })} />
                </div>
              </div>
              <PhotoPicker memorialId={m.id} media={media} setMedia={setMedia} heroId={m.hero_media_id} setHero={(id) => setM((c) => ({ ...c, hero_media_id: id }))} single />
            </div>

            {!signedIn ? <SaveProgress memorialId={m.id} /> : null}

            <div className="mt-12 flex justify-end">
              <button type="button" className={primaryBtn} onClick={() => go(2)} disabled={!m.pet_name.trim()}>
                Continue to memories
              </button>
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section aria-labelledby="step-title">
            <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display-5 text-ink outline-none md:display-4">
              Your memories of {name}
            </h1>
            <p className="mt-3 body-3 text-muted">
              Answer only what you want to. Short answers are enough, and we never add words you did not write.
            </p>
            <div className="mt-10 space-y-10">
              {memoryQuestions.map((q) => (
                <div key={q.id} className="space-y-3">
                  <Label htmlFor={`q-${q.id}`} hint={q.hint}>
                    {q.label}
                  </Label>
                  <textarea
                    id={`q-${q.id}`}
                    rows={q.rows ?? 4}
                    maxLength={2000}
                    className={`${inputCls} resize-y`}
                    value={m.answers[q.id] ?? ""}
                    onChange={(e) => field({ answers: { ...m.answers, [q.id]: e.target.value } }, { answers: { [q.id]: e.target.value } })}
                  />
                </div>
              ))}
            </div>
            <div className="mt-12 flex flex-wrap justify-between gap-3">
              <button type="button" className={quietBtn} onClick={() => go(1)}>
                Back
              </button>
              <button type="button" className={primaryBtn} onClick={() => go(3)}>
                Continue to photos
              </button>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section aria-labelledby="step-title">
            <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display-5 text-ink outline-none md:display-4">
              Photos and sounds
            </h1>
            <p className="mt-3 body-3 text-muted">
              Add the photos you love most. Location data is removed from every photo before it is saved. Tap the star to choose the main photo.
            </p>
            <div className="mt-10 space-y-12">
              <PhotoPicker memorialId={m.id} media={media} setMedia={setMedia} heroId={m.hero_media_id} setHero={(id) => setM((c) => ({ ...c, hero_media_id: id }))} />
              <AudioPicker memorialId={m.id} media={media} setMedia={setMedia} name={name} />
            </div>
            <div className="mt-12 flex flex-wrap justify-between gap-3">
              <button type="button" className={quietBtn} onClick={() => go(2)}>
                Back
              </button>
              <button type="button" className={primaryBtn} onClick={() => go(4)}>
                Continue to sharing
              </button>
            </div>
          </section>
        ) : null}

        {step === 4 ? (
          <ShareStep
            m={m}
            headingRef={headingRef}
            signedIn={signedIn}
            onPublished={(saved) => {
              setM((c) => ({ ...c, ...saved }));
              track("memorial_publish", { visibility: saved.visibility });
              router.refresh();
            }}
            back={() => go(3)}
          />
        ) : null}
        {step === 4 ? (
          <div className="mt-16 border-t border-line pt-12">
            <GardenSettings m={m} onChange={(patch, apiPatch) => field(patch, apiPatch)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Save progress (anonymous drafts) ---------- */

function SaveProgress({ memorialId }: { memorialId: string }) {
  return (
    <aside className="mt-12 rounded-2xl border border-line bg-sage-soft/60 p-6">
      <p className="title-2 text-ink">Keep this safe</p>
      <p className="mt-1 body-6 text-muted">
        Your words are saved in this browser. Add your email to come back from any device for the next 30 days. No password needed.
      </p>
      <div className="mt-4 max-w-md">
        <LoginForm next={`/create/${memorialId}`} compact />
      </div>
    </aside>
  );
}

/* ---------- Photos ---------- */

function PhotoPicker({
  memorialId,
  media,
  setMedia,
  heroId,
  setHero,
  single = false,
}: {
  memorialId: string;
  media: BuilderMedia[];
  setMedia: React.Dispatch<React.SetStateAction<BuilderMedia[]>>;
  heroId: string | null;
  setHero: (id: string) => void;
  single?: boolean;
}) {
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const photos = media.filter((x) => x.kind === "photo");
  const hero = photos.find((p) => p.id === heroId) ?? photos[0];

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    const list = Array.from(files).slice(0, single ? 1 : 20);
    setBusy(list.length);
    for (const f of list) {
      try {
        const prepared = await preparePhoto(f);
        const fd = new FormData();
        fd.append("file", new File([prepared.blob], "photo", { type: prepared.type }));
        fd.append("kind", "photo");
        if (prepared.width) fd.append("width", String(prepared.width));
        if (prepared.height) fd.append("height", String(prepared.height));
        const r = await api<{ media: BuilderMedia }>(`/api/memorials/${memorialId}/media`, { method: "POST", body: fd });
        setMedia((cur) => [...cur, r.media]);
        if (!heroId && !photos.length) setHero(r.media.id);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }

  async function remove(id: string) {
    setMedia((cur) => cur.filter((x) => x.id !== id));
    await api(`/api/memorials/${memorialId}/media?mediaId=${id}`, { method: "DELETE" }).catch(() => {});
  }

  async function makeHero(id: string) {
    setHero(id);
    await api(`/api/memorials/${memorialId}/media`, { method: "PATCH", json: { heroId: id } }).catch(() => {});
  }

  if (single) {
    return (
      <div className="space-y-3">
        <p className="title-3 text-ink">A photo of them</p>
        <p className="caption-2 text-muted">Optional. You can add more photos later.</p>
        <div className="flex items-center gap-4">
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(hero.storage_key)} alt="" className="h-24 w-24 rounded-2xl object-cover" />
          ) : (
            <div className="grid h-24 w-24 place-items-center rounded-2xl border border-dashed border-line bg-surface text-muted">
              <UploadSimple aria-hidden className="h-6 w-6" />
            </div>
          )}
          <label className={`${quietBtn} cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40`}>
            {busy ? "Adding…" : hero ? "Choose another photo" : "Choose a photo"}
            <input type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={(e) => upload(e.target.files)} />
          </label>
        </div>
        {error ? (
          <p role="alert" className="body-6 text-sage-deep">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="heading-6 text-ink">Photos</h2>
        <label className={`${quietBtn} cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40`}>
          <UploadSimple aria-hidden className="h-4 w-4" />
          {busy ? `Adding ${busy}…` : "Add photos"}
          <input type="file" accept="image/*,.heic,.heif" multiple className="sr-only" onChange={(e) => upload(e.target.files)} />
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-3 body-6 text-sage-deep">
          {error}
        </p>
      ) : null}
      {photos.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((p) => {
            const isHero = (heroId ?? photos[0]?.id) === p.id;
            return (
              <li key={p.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-sage-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(p.storage_key)} alt="" loading="lazy" className="h-full w-full object-cover" />
                <div className="absolute inset-x-2 top-2 flex justify-between">
                  <button
                    type="button"
                    onClick={() => makeHero(p.id)}
                    aria-pressed={isHero}
                    aria-label={isHero ? "Main photo" : "Make this the main photo"}
                    className={`grid h-9 w-9 place-items-center rounded-full transition-colors duration-300 ${isHero ? "bg-glow text-ink" : "bg-cream/85 text-ink hover:bg-cream"}`}
                  >
                    <Star aria-hidden weight={isHero ? "fill" : "regular"} className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    aria-label="Remove this photo"
                    className="grid h-9 w-9 place-items-center rounded-full bg-cream/85 text-ink transition-colors duration-300 hover:bg-cream"
                  >
                    <Trash aria-hidden className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center body-6 text-muted">
          No photos yet. Choose a few you love; you can add up to 40.
        </p>
      )}
    </div>
  );
}

/* ---------- Voice note and pet sounds ---------- */

function AudioPicker({
  memorialId,
  media,
  setMedia,
  name,
}: {
  memorialId: string;
  media: BuilderMedia[];
  setMedia: React.Dispatch<React.SetStateAction<BuilderMedia[]>>;
  name: string;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const audio = media.filter((x) => x.kind !== "photo");

  async function send(blob: Blob, kind: "voice" | "sound") {
    const fd = new FormData();
    const type = (blob.type || "audio/webm").split(";")[0];
    fd.append("file", new File([blob], "audio", { type }));
    fd.append("kind", kind);
    try {
      const r = await api<{ media: BuilderMedia }>(`/api/memorials/${memorialId}/media`, { method: "POST", body: fd });
      setMedia((cur) => [...cur, r.media]);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported?.(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (tick.current) clearInterval(tick.current);
        setRecording(false);
        void send(new Blob(chunks, { type: r.mimeType }), "voice");
      };
      rec.current = r;
      r.start();
      setSeconds(0);
      setRecording(true);
      tick.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 60) r.state === "recording" && r.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("We could not use the microphone. You can allow it in your browser settings, or upload a recording instead.");
    }
  }

  async function remove(id: string) {
    setMedia((cur) => cur.filter((x) => x.id !== id));
    await api(`/api/memorials/${memorialId}/media?mediaId=${id}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <div>
      <h2 className="heading-6 text-ink">Voices and sounds</h2>
      <p className="mt-2 body-6 text-muted">
        Optional. Record a few words to {name}, up to a minute, or upload a recording of their bark, purr or chirp.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {recording ? (
          <button type="button" className={primaryBtn} onClick={() => rec.current?.stop()}>
            <Stop aria-hidden weight="fill" className="h-4 w-4" />
            Stop recording ({seconds}s)
          </button>
        ) : (
          <button type="button" className={quietBtn} onClick={start}>
            <Microphone aria-hidden className="h-4 w-4" />
            Record a voice note
          </button>
        )}
        <label className={`${quietBtn} cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40`}>
          <Waveform aria-hidden className="h-4 w-4" />
          Upload their sound
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void send(f, "sound");
            }}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-3 body-6 text-sage-deep">
          {error}
        </p>
      ) : null}
      {audio.length ? (
        <ul className="mt-6 space-y-3">
          {audio.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3">
              <span className="caption-1 text-muted">{a.kind === "voice" ? "Your voice note" : `${name}'s sound`}</span>
              <audio controls preload="none" src={mediaUrl(a.storage_key)} className="h-10 flex-1" />
              <button type="button" onClick={() => remove(a.id)} aria-label="Remove this recording" className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft">
                <Trash aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------- Garden ---------- */

function GardenSettings({ m, onChange }: { m: BuilderMemorial; onChange: (patch: Partial<BuilderMemorial>, apiPatch: Record<string, unknown>) => void }) {
  return (
    <section aria-label="Their garden">
      <h2 className="display-5 text-ink">Their garden</h2>
      <p className="mt-2 body-6 text-muted">An old oak in a quiet meadow, with a resting place under it. Friends can plant flowers, light candles and leave a porchlight on. Choose the resting place.</p>
      <fieldset className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <legend className="sr-only">Resting place under the tree</legend>
        {centerpieces.map((c) => (
          <label
            key={c.id}
            className={`flex cursor-pointer flex-col items-center rounded-2xl border p-3 text-center transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
              (m.garden_centerpiece ?? "mound") === c.id ? "border-ink bg-surface" : "border-line bg-surface/60 hover:bg-surface"
            }`}
          >
            <input type="radio" name="centerpiece" className="sr-only" checked={(m.garden_centerpiece ?? "mound") === c.id} onChange={() => onChange({ garden_centerpiece: c.id }, { gardenCenterpiece: c.id })} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={gardenSrc(`cp-${c.id}`)} alt="" loading="lazy" className="h-16 w-full object-contain" />
            <span className="mt-2 title-4 text-ink">{c.label}</span>
            <span className="mt-0.5 block caption-5 text-muted">{c.plaque ? "Their name is carved on it." : c.description}</span>
          </label>
        ))}
      </fieldset>
      <ArrangeGarden m={m} onChange={onChange} />
      <fieldset className="mt-6">
        <legend className="title-3 text-ink">Where do you live?</legend>
        <p className="caption-2 text-muted">So the garden follows your seasons.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ["north", "North of the equator"],
              ["south", "South of the equator"],
            ] as const
          ).map(([v, label]) => (
            <label
              key={v}
              className={`cursor-pointer rounded-full border px-4 py-2 body-5 transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
                m.hemisphere === v ? "border-ink bg-ink text-cream" : "border-line bg-surface text-ink hover:bg-sage-soft"
              }`}
            >
              <input type="radio" name="hemisphere" className="sr-only" checked={m.hemisphere === v} onChange={() => onChange({ hemisphere: v }, { hemisphere: v })} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

/** A live preview of the garden where the family moves and turns the resting place. */
function ArrangeGarden({ m, onChange }: { m: BuilderMemorial; onChange: (patch: Partial<BuilderMemorial>, apiPatch: Record<string, unknown>) => void }) {
  const layout = parseLayout(m.garden_layout);
  const cpId = m.garden_centerpiece || "mound";
  const hasFront = `cp-${cpId}-front` in gardenManifest;
  const set = (next: GardenLayout) => onChange({ garden_layout: JSON.stringify(next) }, { gardenLayout: next });
  const clampCp = (x: number, z: number) => ({
    x: Math.round(Math.min(CENTERPIECE_BOUNDS.x, Math.max(-CENTERPIECE_BOUNDS.x, x)) * 100) / 100,
    z: Math.round(Math.min(CENTERPIECE_BOUNDS.zMax, Math.max(CENTERPIECE_BOUNDS.zMin, z)) * 100) / 100,
  });
  const move = (dx: number, dz: number) => set({ cp: { ...layout.cp, ...clampCp(layout.cp.x + dx, layout.cp.z + dz) } });
  // dragging in the preview moves the resting place; saved once the finger or mouse settles
  const [drag, setDrag] = useState<{ x: number; z: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pick = useCallback(
    (x: number, z: number) => {
      const c = clampCp(x, z);
      setDrag(c);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setDrag(null);
        onChange({ garden_layout: JSON.stringify({ cp: { ...parseLayout(m.garden_layout).cp, ...c } }) }, { gardenLayout: { cp: { ...parseLayout(m.garden_layout).cp, ...c } } });
      }, 350);
    },
    [m.garden_layout, onChange],
  );
  const shown: GardenLayout = drag ? { cp: { ...layout.cp, ...drag } } : layout;
  const btn = "grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink transition-transform duration-300 hover:bg-sage-soft active:scale-95";
  const faces: { id: Facing; label: string }[] = [
    { id: "left", label: "Facing left" },
    { id: "front", label: "Facing front" },
    { id: "right", label: "Facing right" },
  ];
  return (
    <div className="mt-6">
      <p className="title-3 text-ink">Arrange it under the tree</p>
      <p className="caption-2 text-muted">Drag it in the picture or use the arrows, then choose which way it faces. Visitors see it just like this.</p>
      <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-3xl border border-line sm:aspect-video">
        <GardenWorld gifts={[]} season={seasonFor(m.hemisphere)} petName={m.pet_name || "Your pet"} centerpiece={cpId} layout={shown} onPick={pick} light="day" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => move(-0.25, 0)} aria-label="Move left"><ArrowLeft aria-hidden className="h-4 w-4" /></button>
        <button type="button" className={btn} onClick={() => move(0, -0.25)} aria-label="Move further back"><ArrowUp aria-hidden className="h-4 w-4" /></button>
        <button type="button" className={btn} onClick={() => move(0, 0.25)} aria-label="Move closer"><ArrowDown aria-hidden className="h-4 w-4" /></button>
        <button type="button" className={btn} onClick={() => move(0.25, 0)} aria-label="Move right"><ArrowRight aria-hidden className="h-4 w-4" /></button>
        <div role="radiogroup" aria-label="Which way it faces" className="ml-1 inline-flex rounded-full border border-line bg-surface p-1">
          {faces.map((f) => {
            const disabled = f.id === "front" && !hasFront;
            const on = layout.cp.face === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                title={disabled ? "The front view is being painted" : undefined}
                onClick={() => set({ cp: { ...layout.cp, face: f.id } })}
                className={`h-8 rounded-full px-3 body-5 transition-colors duration-300 disabled:cursor-not-allowed disabled:text-muted/60 ${on ? "bg-ink text-cream" : "text-ink hover:bg-sage-soft"}`}
              >
                {f.label.replace("Facing ", "")}
                {disabled ? " (soon)" : ""}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => set(parseLayout({}))} className="inline-flex h-10 items-center rounded-full px-3 body-5 text-muted hover:text-ink">
          Reset
        </button>
      </div>
    </div>
  );
}

/* ---------- Share ---------- */

function ShareStep({
  m,
  headingRef,
  signedIn,
  onPublished,
  back,
}: {
  m: BuilderMemorial;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  signedIn: boolean;
  onPublished: (m: BuilderMemorial) => void;
  back: () => void;
}) {
  const [visibility, setVisibility] = useState<"public" | "private">(m.visibility);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/m/${m.slug}`;
  const published = m.status === "published";

  async function publish() {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ memorial: BuilderMemorial }>(`/api/memorials/${m.id}/publish`, { method: "POST", json: { visibility } });
      onPublished(r.memorial);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="step-title">
      <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display-5 text-ink outline-none md:display-4">
        {published ? `${m.pet_name}'s memorial is ready` : "Who can visit?"}
      </h1>
      <p className="mt-3 body-3 text-muted">
        {published
          ? "You can keep editing it at any time. Changes appear straight away."
          : "Nothing is shared until you choose. You can change this later."}
      </p>

      <fieldset className="mt-10 grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Visibility</legend>
        {(
          [
            ["private", "Only people with the link", "Hidden from search engines. Share the link with family and friends."],
            ["public", "Anyone", "Anyone with the link can visit, and search engines may list it."],
          ] as const
        ).map(([v, title, text]) => (
          <label
            key={v}
            className={`cursor-pointer rounded-2xl border p-5 transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
              visibility === v ? "border-ink bg-surface" : "border-line bg-surface/60 hover:bg-surface"
            }`}
          >
            <input type="radio" name="visibility" className="sr-only" checked={visibility === v} onChange={() => setVisibility(v)} />
            <span className="flex items-center gap-2 title-2 text-ink">
              <span className={`h-4 w-4 rounded-full border-2 ${visibility === v ? "border-ink bg-ink" : "border-line"}`} aria-hidden />
              {title}
            </span>
            <span className="mt-2 block body-6 text-muted">{text}</span>
          </label>
        ))}
      </fieldset>

      {error ? (
        <p role="alert" className="mt-4 body-6 text-sage-deep">
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className={primaryBtn} onClick={publish} disabled={busy}>
          {busy ? "Saving…" : published ? "Save sharing choice" : `Open ${m.pet_name}'s memorial`}
        </button>
        <button type="button" className={quietBtn} onClick={back}>
          Back
        </button>
      </div>

      {published ? (
        <div className="mt-10 rounded-2xl border border-line bg-surface p-6">
          <p className="title-3 text-ink">The link to share</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <code className="min-w-0 flex-1 truncate rounded-xl bg-sage-soft px-3 py-2 body-6 text-ink">{url}</code>
            <button
              type="button"
              className={quietBtn}
              onClick={async () => {
                await navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <Link href={`/m/${m.slug}`} className={primaryBtn}>
              Visit the memorial
            </Link>
          </div>
          {!signedIn ? (
            <p className="mt-4 caption-2 text-muted">Add your email in step one to keep editing it from other devices.</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
