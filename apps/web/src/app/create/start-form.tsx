"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { species } from "@/content/questions";
import { api } from "@/lib/client/api";
import { track } from "@/lib/analytics";
import { inputCls, Label, primaryBtn } from "@/components/app/form";

export function StartForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("dog");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{ memorial: { id: string } }>("/api/memorials", { method: "POST", json: { petName: name, species: kind } });
      track("memorial_start", { species: kind });
      router.push(`/create/${r.memorial.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <div className="space-y-3">
        <Label htmlFor="pet-name">Their name</Label>
        <input id="pet-name" required maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Biscuit" />
      </div>
      <fieldset>
        <legend className="title-3 text-ink">They were a</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {species.map((s) => (
            <label
              key={s.id}
              className={`cursor-pointer rounded-full border px-4 py-2 body-5 transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage/40 ${
                kind === s.id ? "border-ink bg-ink text-cream" : "border-line bg-surface text-ink hover:bg-sage-soft"
              }`}
            >
              <input type="radio" name="species" value={s.id} checked={kind === s.id} onChange={() => setKind(s.id)} className="sr-only" />
              {s.label}
            </label>
          ))}
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="body-6 text-sage-deep">
          {error}
        </p>
      ) : null}
      <button type="submit" className={primaryBtn} disabled={busy || !name.trim()}>
        {busy ? "One moment…" : "Begin their memorial"}
      </button>
    </form>
  );
}
