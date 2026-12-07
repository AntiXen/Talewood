import { z } from "zod";
import { clampSpot, flowerVariants, giftByKind, GIFT_LIMITS } from "@/content/gifts";
import { fail, json, mutation, readJson } from "@/lib/server/http";
import { addGift, deleteGift, getEditable, getMemorial, setGiftHidden } from "@/lib/server/memorials";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({
  kind: z.string().max(20),
  variant: z.string().max(20).optional(),
  name: z.string().trim().min(1).max(GIFT_LIMITS.name),
  note: z.string().trim().max(GIFT_LIMITS.note).optional(),
  x: z.number().optional(),
  z: z.number().optional(),
  flip: z.boolean().optional(),
  website: z.string().optional(), // honeypot
});
const recent = new Map<string, number>();

/** A visitor leaves a gift in the garden. Premium gifts need checkout, which opens in a later phase. */
export const POST = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const m = await getMemorial(id);
  if (!m || m.status !== "published") return fail("This memorial could not be found.", 404);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Please add your name so the family knows who visited.");
  const g = parsed.data;
  if (g.website) return json({ ok: true });
  const def = giftByKind(g.kind);
  if (!def) return fail("Please choose a gift.");
  if (def.premium) return fail("This gift will be available soon.", 402);
  const variant = g.kind === "flower" ? (flowerVariants.find((f) => f.id === g.variant)?.id ?? "rose") : null;

  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  const k = `${ip}:${id}`;
  if (Date.now() - (recent.get(k) ?? 0) < GIFT_LIMITS.perVisitorSeconds * 1000) return fail("Please wait a moment before leaving another gift.", 429);
  recent.set(k, Date.now());

  const gift = await addGift(id, { kind: g.kind, variant, name: g.name, note: g.note || null, spot: clampSpot(g.x, g.z), flip: !!g.flip });
  return json({ gift }, 201);
});

/** Owner hides or shows a gift: { giftId, hidden } */
export const PATCH = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  if (!(await getEditable(id))) return fail("Only the owner can do this.", 403);
  const body = await readJson<{ giftId?: string; hidden?: boolean }>(req);
  if (!body?.giftId) return fail("Missing gift.");
  await setGiftHidden(id, body.giftId, !!body.hidden);
  return json({ ok: true });
});

export const DELETE = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  if (!(await getEditable(id))) return fail("Only the owner can do this.", 403);
  const giftId = new URL(req.url).searchParams.get("giftId");
  if (giftId) await deleteGift(id, giftId);
  return json({ ok: true });
});
