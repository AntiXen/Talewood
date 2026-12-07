"use client";

import { useId, useState } from "react";
import { api } from "@/lib/client/api";
import { inputCls, Label, primaryBtn } from "@/components/app/form";

export function LoginForm({ next, compact = false }: { next: string; compact?: boolean }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const [demoLink, setDemoLink] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      const r = await api<{ sent: boolean; demoLink?: string }>("/api/auth/request", { method: "POST", json: { email, next } });
      setDemoLink(r.demoLink ?? null);
      setState("sent");
    } catch (err) {
      setMessage((err as Error).message);
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-line bg-surface p-6">
        <p className="title-2 text-ink">{demoLink ? "Your sign-in link is ready" : "Check your email"}</p>
        {demoLink ? (
          <>
            <p className="mt-2 body-6 text-muted">
              During the preview we show the link here instead of emailing it. It works once, for 30 minutes.
            </p>
            <a href={demoLink} className={`${primaryBtn} mt-5`}>
              Continue to Talewood
            </a>
          </>
        ) : (
          <p className="mt-2 body-6 text-muted">We sent a link to {email}. It works once, for 30 minutes.</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {!compact ? <Label htmlFor={`${id}-email`}>Your email</Label> : null}
      <input
        id={`${id}-email`}
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        aria-label={compact ? "Your email" : undefined}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={inputCls}
      />
      {state === "error" ? (
        <p role="alert" className="body-6 text-sage-deep">
          {message}
        </p>
      ) : null}
      <button type="submit" className={primaryBtn} disabled={state === "busy" || !email.includes("@")}>
        {state === "busy" ? "Sending…" : "Send my sign-in link"}
      </button>
    </form>
  );
}
