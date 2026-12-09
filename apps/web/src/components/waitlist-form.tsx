"use client";

import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { track } from "@/lib/analytics";

type Props = {
  kind?: "family" | "partner";
  cta?: string;
  dark?: boolean;
  /** The small promise under the form. */
  note?: string;
};

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function WaitlistForm({ kind = "family", cta = "Save my place", dark = false, note = "One email when we open. Nothing else, ever, unless you ask." }: Props) {
  const source = usePathname();
  const uid = useId();
  const [email, setEmail] = useState("");
  const [petName, setPetName] = useState("");
  const [organization, setOrganization] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!emailOk(email)) {
      setState("error");
      setMessage("That email address looks incomplete. Please check it and try again.");
      return;
    }
    if (kind === "partner" && !organization.trim()) {
      setState("error");
      setMessage("Please add the name of your practice or business.");
      return;
    }
    setState("sending");
    const company = (e.currentTarget.elements.namedItem("company") as HTMLInputElement | null)?.value ?? "";
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, kind, source, petName, organization, website, company }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "We could not save this right now.");
      setState("done");
      track("waitlist_join", { source, kind });
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "We could not save this right now.");
    }
  }

  const field = dark
    ? "bg-white/10 text-paper placeholder:text-paper/50 border-white/15 focus:border-lantern"
    : "bg-surface text-ink placeholder:text-muted/70 border-line focus:border-sage";

  if (state === "done") {
    return (
      <div role="status" className={`rounded-2xl border p-6 ${dark ? "border-white/15 bg-white/5" : "border-line bg-surface"}`}>
        <p className={`title-2 ${dark ? "text-paper" : "text-ink"}`}>
          {kind === "partner" ? "Thank you. We have your application." : "Thank you. Your place is saved."}
        </p>
        <p className={`mt-2 body-6 ${dark ? "text-paper/70" : "text-muted"}`}>
          {kind === "partner"
            ? "We read every application ourselves and will write back within a few days."
            : "We will write once, when we open. No other emails, and you can leave the list anytime."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="w-full" aria-label={kind === "partner" ? "Partner application" : "Join the waitlist"}>
      <div className="hidden" aria-hidden="true">
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="grid gap-3">
          <label className="sr-only" htmlFor={`email-${uid}`}>
            Email address
          </label>
          <input
            id={`email-${uid}`}
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            placeholder="Your email address"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (state === "error") setState("idle");
            }}
            aria-invalid={state === "error"}
            aria-describedby={state === "error" ? `err-${uid}` : undefined}
            className={`h-12 w-full rounded-xl border px-4 body-3 outline-none transition-colors duration-300 ${field}`}
          />
          {kind === "family" ? (
            <>
              <label className="sr-only" htmlFor={`pet-${uid}`}>
                Their name (optional)
              </label>
              <input
                id={`pet-${uid}`}
                type="text"
                autoComplete="off"
                placeholder="Their name, if you would like to share it"
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                className={`h-12 w-full rounded-xl border px-4 body-3 outline-none transition-colors duration-300 ${field}`}
              />
            </>
          ) : (
            <>
              <label className="sr-only" htmlFor={`org-${uid}`}>
                Practice or business name
              </label>
              <input
                id={`org-${uid}`}
                type="text"
                required
                placeholder="Practice or business name"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className={`h-12 w-full rounded-xl border px-4 body-3 outline-none transition-colors duration-300 ${field}`}
              />
              <label className="sr-only" htmlFor={`site-${uid}`}>
                Website (optional)
              </label>
              <input
                id={`site-${uid}`}
                type="url"
                placeholder="Website (optional)"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className={`h-12 w-full rounded-xl border px-4 body-3 outline-none transition-colors duration-300 ${field}`}
              />
            </>
          )}
        </div>
        <button
          type="submit"
          disabled={state === "sending"}
          onClick={() => track("cta_click", { label: cta })}
          className={`h-12 self-start rounded-xl px-5 button-md transition-transform duration-300 ease-[var(--ease-soft)] hover:-translate-y-px active:scale-[0.98] disabled:opacity-60 ${
            dark ? "bg-lantern text-ink" : "bg-ink text-paper"
          }`}
        >
          {state === "sending" ? "Saving" : cta}
        </button>
      </div>
      {state === "error" ? (
        <p id={`err-${uid}`} role="alert" className={`mt-3 body-6 ${dark ? "text-lantern-soft" : "text-[#9a3b2e]"}`}>
          {message}
        </p>
      ) : (
        <p className={`mt-3 caption-5 ${dark ? "text-paper/60" : "text-muted"}`}>
          {note}
        </p>
      )}
    </form>
  );
}
