import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

export type WaitlistEntry = {
  email: string;
  kind: "family" | "partner";
  source: string;
  petName?: string;
  organization?: string;
  website?: string;
  country?: string;
  createdAt: string;
};

/** The slice of Cloudflare's D1 API this file uses. */
type D1Like = {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
};

/** Returns the D1 database bound as DB when running on Cloudflare, otherwise null. */
async function getDb(): Promise<D1Like | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    return ((env as Record<string, unknown>).DB as D1Like | undefined) ?? null;
  } catch {
    return null;
  }
}

/**
 * Stores a waitlist entry.
 * 1. On Cloudflare: the `talewood` D1 database (binding DB). Signing up twice with the same
 *    email updates the entry rather than adding a duplicate.
 * 2. Optional copy to WAITLIST_WEBHOOK_URL (for example a Google Sheet), if set.
 * 3. Local development without either: a JSON lines file in .data/.
 */
export async function saveWaitlistEntry(entry: WaitlistEntry): Promise<void> {
  const db = await getDb();
  let stored = false;

  if (db) {
    await db
      .prepare(
        `INSERT INTO waitlist (email, kind, source, pet_name, organization, website, country, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT (email, kind) DO UPDATE SET
           pet_name = COALESCE(excluded.pet_name, waitlist.pet_name),
           organization = COALESCE(excluded.organization, waitlist.organization),
           website = COALESCE(excluded.website, waitlist.website)`,
      )
      .bind(
        entry.email,
        entry.kind,
        entry.source,
        entry.petName ?? null,
        entry.organization ?? null,
        entry.website ?? null,
        entry.country ?? null,
        entry.createdAt,
      )
      .run();
    stored = true;
  }

  const hook = process.env.WAITLIST_WEBHOOK_URL;
  if (hook) {
    const res = await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(entry) });
    if (!res.ok && !stored) throw new Error(`Waitlist webhook answered ${res.status}`);
    stored = stored || res.ok;
  }

  if (stored) return;

  try {
    const dir = path.join(process.cwd(), ".data");
    await mkdir(dir, { recursive: true });
    await appendFile(path.join(dir, "waitlist.jsonl"), JSON.stringify(entry) + "\n", "utf8");
  } catch {
    // No database and no disk: fail loudly so the visitor is told to try again.
    throw new Error("No place to store waitlist entries");
  }
}
