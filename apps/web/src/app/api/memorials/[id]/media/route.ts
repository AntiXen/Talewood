import { LIMITS } from "@/content/questions";
import { newId } from "@/lib/server/crypto";
import { fail, json, mutation, readJson } from "@/lib/server/http";
import { addMedia, getEditable, listMedia, removeMedia, setHero } from "@/lib/server/memorials";
import { putFile, stripJpegMetadata } from "@/lib/server/storage";

type Ctx = { params: Promise<{ id: string }> };

const PHOTO = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const AUDIO = ["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav"];
const ext = (mime: string) =>
  ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg" })[mime] ?? "webm";

/** Upload one photo, voice note or pet sound. Photos arrive already resized and stripped by the browser. */
export const POST = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const m = await getEditable(id);
  if (!m) return fail("This memorial could not be found.", 404);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = String(form?.get("kind") ?? "photo");
  if (!(file instanceof File)) return fail("Please choose a file.");
  if (!["photo", "voice", "sound"].includes(kind)) return fail("Unknown upload type.");

  const mime = (file.type || "").split(";")[0].toLowerCase();
  if (kind === "photo") {
    if (!PHOTO.includes(mime)) return fail("Photos can be JPEG, PNG, WebP or HEIC.");
    if (file.size > LIMITS.photoBytes) return fail("This photo is over 12 MB. Please choose a smaller one.");
    const count = (await listMedia(id)).filter((x) => x.kind === "photo").length;
    if (count >= LIMITS.photos) return fail(`A memorial can hold up to ${LIMITS.photos} photos.`);
  } else {
    if (!AUDIO.includes(mime)) return fail("Recordings can be MP3, M4A, WAV, OGG or WebM.");
    if (file.size > LIMITS.audioBytes) return fail("This recording is over 6 MB. Please keep it under a minute.");
  }

  let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
  if (mime === "image/jpeg") bytes = stripJpegMetadata(bytes);
  const mediaId = newId();
  const key = `m/${id}/${mediaId}.${ext(mime)}`;
  try {
    await putFile(key, bytes, mime);
  } catch (e) {
    if (e instanceof Error && e.message === "too-large-for-fallback") return fail("This file is too large for the preview. Please try a smaller one.");
    throw e;
  }
  const num = (v: FormDataEntryValue | null | undefined) => (v && Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);
  const row = await addMedia({
    id: mediaId,
    memorial_id: id,
    kind: kind as "photo" | "voice" | "sound",
    storage_key: key,
    mime,
    bytes: bytes.byteLength,
    width: num(form?.get("width")),
    height: num(form?.get("height")),
    caption: String(form?.get("caption") ?? "").slice(0, 200) || null,
  });
  return json({ media: row }, 201);
});

/** Set the main photo: { heroId } */
export const PATCH = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  if (!(await getEditable(id))) return fail("This memorial could not be found.", 404);
  const body = await readJson<{ heroId?: string }>(req);
  if (body?.heroId) await setHero(id, body.heroId);
  return json({ ok: true });
});

export const DELETE = mutation(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  if (!(await getEditable(id))) return fail("This memorial could not be found.", 404);
  const mediaId = new URL(req.url).searchParams.get("mediaId");
  if (mediaId) await removeMedia(id, mediaId);
  return json({ ok: true });
});
