import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

export type WaitlistEntry = {
  email: string;
  kind: "family" | "partner";
  source: string;
  petName?: string;
  organization?: string;
  website?: string;
  createdAt: string;
};

/**
 * Stores a waitlist entry.
 * Production: set WAITLIST_WEBHOOK_URL (for example a Google Sheets Apps Script, Zapier or Make hook).
 * Development: falls back to a local JSON lines file in .data/.
 * Phase 1 of the build replaces this with the NestJS API and PostgreSQL.
 */
export async function saveWaitlistEntry(entry: WaitlistEntry): Promise<void> {
  const hook = process.env.WAITLIST_WEBHOOK_URL;
  if (hook) {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(entry),
    });
    if (!res.ok) throw new Error(`Waitlist webhook answered ${res.status}`);
    return;
  }
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
    throw new Error("WAITLIST_WEBHOOK_URL is not set");
  }
  try {
    const dir = path.join(process.cwd(), ".data");
    await mkdir(dir, { recursive: true });
    await appendFile(path.join(dir, "waitlist.jsonl"), JSON.stringify(entry) + "\n", "utf8");
  } catch {
    // Hosts without a writable disk (Cloudflare Workers): keep the entry in the request logs
    // until WAITLIST_WEBHOOK_URL is set.
    console.log("WAITLIST_ENTRY", JSON.stringify(entry));
  }
}
