"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Eye, EyeSlash, Microphone, Stop, Trash } from "@phosphor-icons/react";
import { api } from "@/lib/client/api";
import { track } from "@/lib/analytics";
import { inputCls, primaryBtn } from "@/components/app/form";

type Entry = {
  id: string;
  name: string;
  message: string;
  hidden: boolean;
  created_at: string;
  audio?: string | null;
};

export function Guestbook({
  memorialId,
  name,
  canSign,
  owner,
  initial,
}: {
  memorialId: string;
  name: string;
  canSign: boolean;
  owner: boolean;
  initial: Entry[];
}) {
  const id = useId();
  const [entries, setEntries] = useState(initial);
  const [who, setWho] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">(
    "idle",
  );
  const [error, setError] = useState("");
  const voice = useVoice();

  async function sign(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      let audio: string | null = null;
      if (voice.blob) {
        const fd = new FormData();
        fd.append("name", who);
        fd.append("message", message);
        fd.append(
          "audio",
          new File([voice.blob], "voice", {
            type: (voice.blob.type || "audio/webm").split(";")[0],
          }),
        );
        await api(`/api/memorials/${memorialId}/guestbook/voice`, {
          method: "POST",
          body: fd,
        });
        audio = voice.url;
        voice.keep();
      } else {
        await api(`/api/memorials/${memorialId}/guestbook`, {
          method: "POST",
          json: {
            name: who,
            message,
            website: (e.target as HTMLFormElement).website?.value,
          },
        });
      }
      setEntries((cur) => [
        {
          id: `new-${Date.now()}`,
          name: who.trim(),
          message: message.trim(),
          hidden: false,
          created_at: new Date().toISOString(),
          audio,
        },
        ...cur,
      ]);
      setMessage("");
      setState("done");
      track("guestbook_sign");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  async function toggle(entry: Entry) {
    setEntries((cur) =>
      cur.map((x) => (x.id === entry.id ? { ...x, hidden: !x.hidden } : x)),
    );
    await api(`/api/memorials/${memorialId}/guestbook`, {
      method: "PATCH",
      json: { entryId: entry.id, hidden: !entry.hidden },
    }).catch(() => {});
  }
  async function remove(entry: Entry) {
    setEntries((cur) => cur.filter((x) => x.id !== entry.id));
    await api(`/api/memorials/${memorialId}/guestbook?entryId=${entry.id}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  return (
    <section
      id="guestbook"
      aria-labelledby={`${id}-title`}
      className="mx-auto grid max-w-[70rem] scroll-mt-24 gap-10 px-5 py-20 md:grid-cols-[1.1fr_1fr] md:gap-16 md:px-8 md:py-24"
    >
      <div className="md:order-1">
        <h2
          id={`${id}-title`}
          className="font-[family-name:var(--font-display)] text-4xl font-medium text-ink md:text-5xl"
        >
          Guestbook
        </h2>
        <p className="mt-3 body-5 font-normal text-ink-soft">
          Words left for {name} and the people who loved them.
        </p>
        {entries.length ? (
          <ul className="mt-6">
            {entries.map((g) => (
              <li
                key={g.id}
                className={`border-t border-line py-6 ${g.hidden ? "opacity-60" : ""}`}
              >
                {g.message ? (
                  <p className="whitespace-pre-line text-lg leading-8 text-ink">
                    {g.message}
                  </p>
                ) : null}
                {g.audio ? (
                  <audio
                    controls
                    preload="none"
                    src={g.audio}
                    className={`${g.message ? "mt-3" : ""} w-full`}
                  />
                ) : null}
                <div className="mt-3 flex items-center gap-3">
                  <p className="caption-1 text-muted">
                    {g.name} ·{" "}
                    {new Date(g.created_at).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                    {g.hidden ? " · hidden from visitors" : ""}
                  </p>
                  {owner && !g.id.startsWith("new-") ? (
                    <span className="ml-auto flex gap-1">
                      <button
                        type="button"
                        onClick={() => toggle(g)}
                        aria-label={
                          g.hidden ? "Show this message" : "Hide this message"
                        }
                        className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft"
                      >
                        {g.hidden ? (
                          <Eye aria-hidden className="h-4 w-4" />
                        ) : (
                          <EyeSlash aria-hidden className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(g)}
                        aria-label="Delete this message"
                        className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft"
                      >
                        <Trash aria-hidden className="h-4 w-4" />
                      </button>
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 border-t border-line pt-6 body-6 text-muted">
            No one has signed yet. A few words are enough.
          </p>
        )}
      </div>
      <div className="md:order-2 md:sticky md:top-24 md:self-start">
        {canSign ? (
          <form
            onSubmit={sign}
            className="space-y-3 rounded-3xl border border-line bg-surface p-6 shadow-[0_1px_0_rgba(58,34,69,0.04)] md:p-7"
          >
            <p className="font-[family-name:var(--font-display)] text-2xl text-ink">
              Leave a few words
            </p>
            <input
              aria-label="Your name"
              required
              maxLength={60}
              placeholder="Your name"
              value={who}
              onChange={(e) => setWho(e.target.value)}
              className={inputCls}
            />
            <textarea
              aria-label="Your message"
              required={!voice.blob}
              maxLength={800}
              rows={3}
              placeholder={`A memory of ${name}, or a few kind words`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`${inputCls} resize-y`}
            />
            <input
              name="website"
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-center gap-3">
              {voice.recording ? (
                <button
                  type="button"
                  onClick={voice.stop}
                  className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 button-sm text-cream"
                >
                  <Stop aria-hidden weight="fill" className="h-4 w-4" /> Stop (
                  {voice.left}s left)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={voice.start}
                  className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 button-sm text-ink hover:bg-sage-soft"
                >
                  <Microphone aria-hidden className="h-4 w-4" />{" "}
                  {voice.blob ? "Record again" : "Or leave a voice message"}
                </button>
              )}
              {voice.url && !voice.recording ? (
                <>
                  <audio controls src={voice.url} className="h-10 max-w-full" />
                  <button
                    type="button"
                    onClick={voice.clear}
                    className="caption-1 text-muted underline underline-offset-4"
                  >
                    Remove
                  </button>
                </>
              ) : null}
            </div>
            {voice.error ? (
              <p role="alert" className="body-6 text-sage-deep">
                {voice.error}
              </p>
            ) : null}
            {state === "error" ? (
              <p role="alert" className="body-6 text-sage-deep">
                {error}
              </p>
            ) : null}
            {state === "done" ? (
              <p role="status" className="body-6 text-ink">
                Thank you. Your words are on the page.
              </p>
            ) : null}
            <button
              type="submit"
              className={primaryBtn}
              disabled={
                state === "busy" ||
                voice.recording ||
                !who.trim() ||
                (!message.trim() && !voice.blob)
              }
            >
              {state === "busy" ? "Adding…" : "Sign the guestbook"}
            </button>
          </form>
        ) : (
          <p className="rounded-2xl bg-sage-soft p-4 body-6 text-ink">
            The guestbook opens once the memorial is shared.
          </p>
        )}
      </div>
    </section>
  );
}

/** Records up to 20 seconds in the browser (Safari and Chrome, no app needed). */
function useVoice() {
  const [recording, setRecording] = useState(false);
  const [left, setLeft] = useState(20);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const kept = useRef(false);

  useEffect(
    () => () => {
      if (url && !kept.current) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(
        (t) => MediaRecorder.isTypeSupported?.(t),
      );
      const r = new MediaRecorder(
        stream,
        type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined,
      );
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        const b = new Blob(chunks, { type: r.mimeType });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setRecording(false);
      };
      rec.current = r;
      kept.current = false;
      r.start();
      setLeft(20);
      setRecording(true);
      timer.current = setInterval(() => {
        setLeft((s) => {
          if (s <= 1 && r.state === "recording") r.stop();
          return Math.max(0, s - 1);
        });
      }, 1000);
    } catch {
      setError(
        "We could not use the microphone. You can allow it in your browser settings, or write a message instead.",
      );
    }
  }
  return {
    recording,
    left,
    blob,
    url,
    error,
    start,
    stop: () => rec.current?.state === "recording" && rec.current.stop(),
    clear: () => {
      setBlob(null);
      setUrl(null);
    },
    keep: () => {
      kept.current = true;
      setBlob(null);
      setUrl(null);
    },
  };
}
