import { z } from "zod";
import { LIMITS } from "@/content/questions";
import { fail, json, mutation, readJson } from "@/lib/server/http";
import { addGuestEntry, deleteGuestEntry, getEditable, getMemorial, setGuestHidden } from "@/lib/server/memorials";

type Ctx = { params: Promise<{ id: string }> };
const entry = z.object({
  name: z.string().trim().min(1).max(LIMITS.guestName),
  message: z.string().trim().min(1).max(LIMITS.guestMessage),
  website: z.string().optional(), // honeypot
});
const recent = new Map<string, number>();

/** Visitors leave a message. */
export const POST = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const m = await getMemorial(id);
  if (!m || m.status !== "published") return fail("This memorial could not be found.", 404);
  const parsed = entry.safeParse(await readJson(req));
  if (!parsed.success) return fail("Please add your name and a few words.");
  if (parsed.data.website) return json({ ok: true });
  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  const last = recent.get(ip) ?? 0;
  if (Date.now() - last < 20_000) return fail("Please wait a moment before writing again.", 429);
  recent.set(ip, Date.now());
  await addGuestEntry(id, parsed.data.name, parsed.data.message);
  return json({ ok: true }, 201);
});

/** Owner hides or shows a message: { entryId, hidden } */
export const PATCH = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  if (!(await getEditable(id))) return fail("Only the owner can do this.", 403);
  const body = await readJson<{ entryId?: string; hidden?: boolean }>(req);
  if (!body?.entryId) return fail("Missing message.");
  await setGuestHidden(id, body.entryId, !!body.hidden);
  return json({ ok: true });
});

export const DELETE = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  if (!(await getEditable(id))) return fail("Only the owner can do this.", 403);
  const entryId = new URL(req.url).searchParams.get("entryId");
  if (entryId) await deleteGuestEntry(id, entryId);
  return json({ ok: true });
});
