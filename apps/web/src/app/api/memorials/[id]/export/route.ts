import { zipSync, strToU8, type Zippable } from "fflate";
import { currentUser } from "@/lib/server/auth";
import { fail } from "@/lib/server/http";
import { getMemorialRow, listGifts, listGuestbook, listMedia, toMemorial } from "@/lib/server/memorials";
import { getFile } from "@/lib/server/storage";

type Ctx = { params: Promise<{ id: string }> };
const MAX_BYTES = 80 * 1024 * 1024;

async function bytesOf(key: string): Promise<Uint8Array | null> {
  if (key.startsWith("static/")) return null;
  const f = await getFile(key);
  if (!f) return null;
  if (f.body instanceof Uint8Array) return f.body;
  return new Uint8Array(await new Response(f.body).arrayBuffer());
}

const safeName = (s: string) => s.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
const ext = (mime: string, key: string) => key.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? mime.split("/")[1]?.split(";")[0] ?? "bin";

/** Everything a family has put into a memorial, as one zip. Only the signed in owner can download it. */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return fail("Please sign in to download your memorial.", 401);
  const row = await getMemorialRow(id);
  if (!row || row.owner_id !== user.id) return fail("This memorial could not be found.", 404);

  const [media, guestbook, gifts] = await Promise.all([listMedia(id), listGuestbook(id, true), listGifts(id, true)]);
  const m = toMemorial(row);
  const files: Zippable = {};
  let total = 0;
  const skipped: string[] = [];

  const add = async (path: string, key: string) => {
    const data = await bytesOf(key);
    if (!data) return null;
    if (total + data.byteLength > MAX_BYTES) {
      skipped.push(path);
      return null;
    }
    total += data.byteLength;
    files[path] = [data, { level: 0 }];
    return path;
  };

  const mediaOut = [];
  for (const [i, x] of media.entries()) {
    const path = `${x.kind === "photo" ? "photos" : "sounds"}/${String(i + 1).padStart(2, "0")}-${safeName(x.caption ?? x.kind)}.${ext(x.mime, x.storage_key)}`;
    mediaOut.push({ file: await add(path, x.storage_key), kind: x.kind, caption: x.caption });
  }
  const bookOut = [];
  for (const g of guestbook) {
    const audio = g.audio_key ? await add(`guestbook-voices/${safeName(g.name)}-${g.id.slice(0, 6)}.webm`, g.audio_key) : null;
    bookOut.push({ name: g.name, message: g.message, hidden: !!g.hidden, written: g.created_at, voice: audio });
  }

  const data = {
    exported_at: new Date().toISOString(),
    memorial: {
      name: m.pet_name,
      species: m.species,
      breed: m.breed,
      born: m.birth_date,
      passed: m.passed_date,
      link: `/m/${m.slug}`,
      status: m.status,
      visibility: m.visibility,
      published: m.published_at,
      garden_open_until: m.garden_until,
      story_answers: m.answers,
    },
    media: mediaOut,
    guestbook: bookOut,
    gifts: gifts.map((g) => ({ gift: g.variant ? `${g.kind} (${g.variant})` : g.kind, from: g.giver_name, note: g.note, left: g.created_at, hidden: !!g.hidden })),
    not_included_because_too_large: skipped,
  };
  files["memorial.json"] = strToU8(JSON.stringify(data, null, 2));
  files["README.txt"] = strToU8(
    `${m.pet_name || "Memorial"}, downloaded from Talewood on ${data.exported_at.slice(0, 10)}.\n\n` +
      `memorial.json holds the story answers, the guestbook and every gift, as plain text you can open anywhere.\n` +
      `The photos and sounds folders hold your original uploads.\n` +
      (skipped.length ? `\nA few files were too large to fit in one download. Write to us and we will send them separately.\n` : ""),
  );

  const zip = zipSync(files);
  const name = `${safeName(m.pet_name || "memorial").toLowerCase()}-talewood.zip`;
  return new Response(zip, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "private, no-store",
    },
  });
}
