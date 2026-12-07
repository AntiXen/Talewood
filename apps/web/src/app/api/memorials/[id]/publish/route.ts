import { fail, json, mutation, readJson } from "@/lib/server/http";
import { publishMemorial } from "@/lib/server/memorials";

export const POST = mutation(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const body = await readJson<{ visibility?: string }>(req);
  const visibility = body?.visibility === "public" ? "public" : "private";
  try {
    const m = await publishMemorial(id, visibility);
    if (!m) return fail("This memorial could not be found.", 404);
    return json({ memorial: m });
  } catch (e) {
    if (e instanceof Error && e.message === "name-required") return fail("Please add their name first.");
    throw e;
  }
});
