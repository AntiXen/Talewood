import { db } from "@/lib/server/env";
import { fail, json, mutation, readJson } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string }> };
const FRESH_MS = 50_000;

/** A visitor's page says "still here" every 20 seconds and learns how many others are in the garden.
    Only a random id made by the page is kept, never who the visitor is, and it is gone within minutes. */
export const POST = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const body = await readJson<{ sid?: unknown; leaving?: unknown }>(req);
  const sid = typeof body?.sid === "string" && /^[a-z0-9]{12,40}$/i.test(body.sid) ? body.sid : null;
  if (!sid || !/^[\w-]{3,64}$/.test(id)) return fail("Bad request.", 400);
  const d = await db();
  const now = Date.now();
  if (body?.leaving) {
    await d.prepare("DELETE FROM presence WHERE memorial_id = ?1 AND sid = ?2").bind(id, sid).run();
    return json({ others: 0 });
  }
  const live = await d.prepare("SELECT 1 FROM memorials WHERE id = ?1 AND status = 'published' AND removed_at IS NULL").bind(id).first();
  if (!live) return fail("Not found.", 404);
  const [, , count] = await d.batch([
    d.prepare("INSERT INTO presence (memorial_id, sid, seen_at) VALUES (?1, ?2, ?3) ON CONFLICT (memorial_id, sid) DO UPDATE SET seen_at = ?3").bind(id, sid, now),
    d.prepare("DELETE FROM presence WHERE seen_at < ?1").bind(now - 10 * 60_000),
    d.prepare("SELECT COUNT(*) AS n FROM presence WHERE memorial_id = ?1 AND sid != ?2 AND seen_at > ?3").bind(id, sid, now - FRESH_MS),
  ]);
  const others = (count.results?.[0] as { n?: number } | undefined)?.n ?? 0;
  return json({ others: Math.min(others, 99) });
});
