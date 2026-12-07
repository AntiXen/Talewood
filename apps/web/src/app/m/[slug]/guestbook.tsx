"use client";

import { useId, useState } from "react";
import { Eye, EyeSlash, Trash } from "@phosphor-icons/react";
import { api } from "@/lib/client/api";
import { track } from "@/lib/analytics";
import { inputCls, primaryBtn } from "@/components/app/form";

type Entry = { id: string; name: string; message: string; hidden: boolean; created_at: string };

export function Guestbook({ memorialId, name, canSign, owner, initial }: { memorialId: string; name: string; canSign: boolean; owner: boolean; initial: Entry[] }) {
  const id = useId();
  const [entries, setEntries] = useState(initial);
  const [who, setWho] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function sign(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      await api(`/api/memorials/${memorialId}/guestbook`, { method: "POST", json: { name: who, message, website: (e.target as HTMLFormElement).website?.value } });
      setEntries((cur) => [{ id: `new-${Date.now()}`, name: who.trim(), message: message.trim(), hidden: false, created_at: new Date().toISOString() }, ...cur]);
      setMessage("");
      setState("done");
      track("guestbook_sign");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  async function toggle(entry: Entry) {
    setEntries((cur) => cur.map((x) => (x.id === entry.id ? { ...x, hidden: !x.hidden } : x)));
    await api(`/api/memorials/${memorialId}/guestbook`, { method: "PATCH", json: { entryId: entry.id, hidden: !entry.hidden } }).catch(() => {});
  }
  async function remove(entry: Entry) {
    setEntries((cur) => cur.filter((x) => x.id !== entry.id));
    await api(`/api/memorials/${memorialId}/guestbook?entryId=${entry.id}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <section aria-labelledby={`${id}-title`} className="mx-auto max-w-2xl px-6 py-12">
      <h2 id={`${id}-title`} className="display-5 text-ink">
        Guestbook
      </h2>
      <p className="mt-2 body-6 text-muted">Leave a few words for {name} and the people who loved them.</p>

      {canSign ? (
        <form onSubmit={sign} className="mt-6 space-y-3 rounded-2xl border border-line bg-surface p-5">
          <input aria-label="Your name" required maxLength={60} placeholder="Your name" value={who} onChange={(e) => setWho(e.target.value)} className={inputCls} />
          <textarea aria-label="Your message" required maxLength={800} rows={3} placeholder={`A memory of ${name}, or a few kind words`} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputCls} resize-y`} />
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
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
          <button type="submit" className={primaryBtn} disabled={state === "busy" || !who.trim() || !message.trim()}>
            {state === "busy" ? "Adding…" : "Sign the guestbook"}
          </button>
        </form>
      ) : (
        <p className="mt-6 rounded-2xl bg-sage-soft p-4 body-6 text-ink">The guestbook opens once the memorial is shared.</p>
      )}

      {entries.length ? (
        <ul className="mt-8 space-y-4">
          {entries.map((g) => (
            <li key={g.id} className={`rounded-2xl border border-line bg-surface p-5 ${g.hidden ? "opacity-60" : ""}`}>
              <p className="whitespace-pre-line body-3 text-ink">{g.message}</p>
              <div className="mt-3 flex items-center gap-3">
                <p className="caption-1 text-muted">
                  {g.name} · {new Date(g.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                  {g.hidden ? " · hidden from visitors" : ""}
                </p>
                {owner && !g.id.startsWith("new-") ? (
                  <span className="ml-auto flex gap-1">
                    <button type="button" onClick={() => toggle(g)} aria-label={g.hidden ? "Show this message" : "Hide this message"} className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft">
                      {g.hidden ? <Eye aria-hidden className="h-4 w-4" /> : <EyeSlash aria-hidden className="h-4 w-4" />}
                    </button>
                    <button type="button" onClick={() => remove(g)} aria-label="Delete this message" className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sage-soft">
                      <Trash aria-hidden className="h-4 w-4" />
                    </button>
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
