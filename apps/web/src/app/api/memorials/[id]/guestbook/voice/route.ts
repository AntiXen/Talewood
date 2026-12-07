import { GIFT_LIMITS } from "@/content/gifts";
import { LIMITS } from "@/content/questions";
import { newId } from "@/lib/server/crypto";
import { fail, json, mutation } from "@/lib/server/http";
import { addGuestEntry, getMemorial } from "@/lib/server/memorials";
import { putFile } from "@/lib/server/storage";

const AUDIO: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav" };
const recent = new Map<string, number>();

/** A visitor leaves a short voice message (up to 20 seconds), recorded in the browser. */
export const POST = mutation(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const m = await getMemorial(id);
  if (!m || m.status !== "published") return fail("This memorial could not be found.", 404);
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  const name = String(form?.get("name") ?? "").trim().slice(0, LIMITS.guestName);
  const message = String(form?.get("message") ?? "").trim().slice(0, LIMITS.guestMessage);
  if (form?.get("website")) return json({ ok: true });
  if (!name) return fail("Please add your name.");
  if (!(file instanceof File)) return fail("The recording did not arrive. Please try again.");
  const mime = (file.type || "").split(";")[0].toLowerCase();
  const ext = AUDIO[mime];
  if (!ext) return fail("This recording format is not supported. Please try another browser.");
  if (file.size > GIFT_LIMITS.voiceBytes) return fail("Voice messages can be up to 20 seconds.");

  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  if (Date.now() - (recent.get(ip) ?? 0) < 20_000) return fail("Please wait a moment before recording again.", 429);
  recent.set(ip, Date.now());

  const key = `m/${id}/g${newId()}.${ext}`;
  await putFile(key, new Uint8Array(await file.arrayBuffer()), mime);
  await addGuestEntry(id, name, message, key);
  return json({ ok: true, audioKey: key }, 201);
});
