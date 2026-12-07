import { fail, json, mutation, readJson } from "@/lib/server/http";
import { deleteMemorial, getEditable, listMedia, updateMemorial } from "@/lib/server/memorials";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const m = await getEditable(id);
  if (!m) return fail("This memorial could not be found.", 404);
  return json({ memorial: m, media: await listMedia(id) });
}

export const PATCH = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const body = await readJson(req);
  if (!body) return fail("Nothing to save.");
  const m = await updateMemorial(id, body);
  if (!m) return fail("This memorial could not be found.", 404);
  return json({ memorial: m, savedAt: new Date().toISOString() });
});

export const DELETE = mutation(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  return (await deleteMemorial(id)) ? json({ ok: true }) : fail("This memorial could not be found.", 404);
});
