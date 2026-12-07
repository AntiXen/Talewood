import { z } from "zod";
import { fail, json, mutation, readJson } from "@/lib/server/http";
import { createDraft } from "@/lib/server/memorials";

const schema = z.object({ petName: z.string().trim().min(1).max(60), species: z.string().max(20).optional() });

export const POST = mutation(async (req: Request) => {
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Please write their name to begin.");
  const m = await createDraft(parsed.data);
  return json({ memorial: m }, 201);
});
