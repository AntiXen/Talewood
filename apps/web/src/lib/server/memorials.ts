import "server-only";
export const REF_COOKIE = "tw_ref";
import { cache } from "react";
import { cookies } from "next/headers";
import { centerpieces, parseLayout } from "@/content/gifts";
import { LIMITS, memoryQuestions, species, type Answers } from "@/content/questions";
import { currentUser, draftKey, type User } from "./auth";
import { newId, sha256, slugFor } from "./crypto";
import { db } from "./env";
import { deleteFile } from "./storage";

export type MemorialRow = {
  id: string;
  slug: string;
  owner_id: string | null;
  draft_key_hash: string | null;
  status: "draft" | "published";
  visibility: "public" | "private";
  pet_name: string;
  species: string | null;
  breed: string | null;
  birth_date: string | null;
  passed_date: string | null;
  hemisphere: string;
  answers: string;
  hero_media_id: string | null;
  step: number;
  garden_theme: string;
  garden_centerpiece: string;
  garden_layout: string;
  garden_until: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  ref_code: string | null;
  is_demo: number;
  reviewed_at: string | null;
  removed_at: string | null;
  removed_reason: string | null;
};

export type MediaRow = {
  id: string;
  memorial_id: string;
  kind: "photo" | "voice" | "sound";
  storage_key: string;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  caption: string | null;
  position: number;
};

export type Memorial = Omit<MemorialRow, "answers" | "draft_key_hash"> & { answers: Answers };

export const toMemorial = (r: MemorialRow): Memorial => {
  const { draft_key_hash: _ignored, ...rest } = r;
  let answers: Answers = {};
  try {
    answers = JSON.parse(r.answers || "{}");
  } catch {}
  return { ...rest, answers };
};

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const validDate = (v: unknown) => (typeof v === "string" && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v) ? v : v === "" ? null : undefined);

/** Starts a memorial. Signed-in users own it at once; others own it through this browser's draft key. */
export async function createDraft(input: { petName: string; species?: string }): Promise<Memorial> {
  const user = await currentUser();
  const key = user ? null : await draftKey(true);
  const id = newId();
  // a partner's link sets this cookie, so the memorial can be credited to them
  const ref = (await cookies()).get(REF_COOKIE)?.value?.slice(0, 40) ?? null;
  const name = clip(input.petName, LIMITS.name) || "";
  const sp = species.some((s) => s.id === input.species) ? input.species : null;
  await (await db())
    .prepare(`INSERT INTO memorials (id, slug, owner_id, draft_key_hash, pet_name, species, ref_code) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
    .bind(id, slugFor(name), user?.id ?? null, key ? await sha256(key) : null, name, sp, ref)
    .run();
  return (await getMemorial(id))!;
}

export async function getMemorialRow(id: string): Promise<MemorialRow | null> {
  return (await db()).prepare(`SELECT * FROM memorials WHERE id = ?1`).bind(id).first<MemorialRow>();
}

export async function getMemorial(id: string): Promise<Memorial | null> {
  const r = await getMemorialRow(id);
  return r ? toMemorial(r) : null;
}

/** Owner check: the signed-in owner, or the browser that started an unclaimed draft. */
export async function canEdit(row: MemorialRow, user?: User | null): Promise<boolean> {
  const u = user === undefined ? await currentUser() : user;
  if (row.owner_id) return !!u && u.id === row.owner_id;
  const key = await draftKey();
  return !!key && !!row.draft_key_hash && (await sha256(key)) === row.draft_key_hash;
}

/** Loads a memorial only if the caller may edit it. */
export async function getEditable(id: string): Promise<Memorial | null> {
  const row = await getMemorialRow(id);
  if (!row || !(await canEdit(row))) return null;
  return toMemorial(row);
}

/** Autosave: applies only known fields, each validated and trimmed. */
export async function updateMemorial(id: string, patch: Record<string, unknown>): Promise<Memorial | null> {
  const row = await getMemorialRow(id);
  if (!row || !(await canEdit(row))) return null;

  const sets: string[] = [];
  const vals: unknown[] = [];
  const set = (col: string, v: unknown) => {
    vals.push(v);
    sets.push(`${col} = ?${vals.length + 1}`);
  };

  if ("petName" in patch) {
    const n = clip(patch.petName, LIMITS.name);
    if (n !== undefined) set("pet_name", n);
  }
  if ("species" in patch && (species.some((s) => s.id === patch.species) || patch.species === null)) set("species", patch.species);
  if ("breed" in patch) set("breed", clip(patch.breed, 80) ?? null);
  for (const [k, col] of [
    ["birthDate", "birth_date"],
    ["passedDate", "passed_date"],
  ] as const) {
    if (k in patch) {
      const d = validDate(patch[k]);
      if (d !== undefined) set(col, d);
    }
  }
  if ("hemisphere" in patch && (patch.hemisphere === "north" || patch.hemisphere === "south")) set("hemisphere", patch.hemisphere);
  if ("step" in patch && Number.isInteger(patch.step) && (patch.step as number) >= 1 && (patch.step as number) <= 4) set("step", patch.step);
  if ("visibility" in patch && (patch.visibility === "public" || patch.visibility === "private")) set("visibility", patch.visibility);
  if ("gardenTheme" in patch && patch.gardenTheme === "park") set("garden_theme", patch.gardenTheme);
  if ("gardenLayout" in patch) set("garden_layout", JSON.stringify(parseLayout(patch.gardenLayout)));
  if ("gardenCenterpiece" in patch && centerpieces.some((c) => c.id === patch.gardenCenterpiece)) set("garden_centerpiece", patch.gardenCenterpiece);
  if ("answers" in patch && patch.answers && typeof patch.answers === "object") {
    const current = toMemorial(row).answers;
    const next: Answers = { ...current };
    for (const q of memoryQuestions) {
      const v = (patch.answers as Record<string, unknown>)[q.id];
      if (v !== undefined) {
        const t = clip(v, LIMITS.answer);
        if (t) next[q.id] = t;
        else delete next[q.id];
      }
    }
    set("answers", JSON.stringify(next));
  }
  if (!sets.length) return toMemorial(row);
  set("updated_at", new Date().toISOString());

  await (await db())
    .prepare(`UPDATE memorials SET ${sets.join(", ")} WHERE id = ?1`)
    .bind(id, ...vals)
    .run();
  return getMemorial(id);
}

/** Every plan keeps the garden open for five years; renewing adds five more. */
export const GARDEN_YEARS = 5;

export async function publishMemorial(id: string, visibility: "public" | "private"): Promise<Memorial | null> {
  const row = await getMemorialRow(id);
  if (!row || !(await canEdit(row))) return null;
  if (!row.pet_name) throw new Error("name-required");
  await (await db())
    .prepare(
      `UPDATE memorials SET status = 'published', visibility = ?2, step = 4,
       published_at = COALESCE(published_at, ?3), updated_at = ?3,
       garden_until = COALESCE(garden_until, ?4) WHERE id = ?1`,
    )
    .bind(id, visibility, new Date().toISOString(), new Date(Date.now() + GARDEN_YEARS * 365.25 * 86400000).toISOString())
    .run();
  return getMemorial(id);
}

export async function deleteMemorial(id: string): Promise<boolean> {
  const row = await getMemorialRow(id);
  if (!row || !(await canEdit(row))) return false;
  for (const m of await listMedia(id)) await deleteFile(m.storage_key);
  const { results: voices } = await (await db()).prepare(`SELECT audio_key FROM guestbook WHERE memorial_id = ?1 AND audio_key IS NOT NULL`).bind(id).all<{ audio_key: string }>();
  for (const v of voices) await deleteFile(v.audio_key);
  await (await db()).prepare(`DELETE FROM memorials WHERE id = ?1`).bind(id).run();
  return true;
}

export async function listMine(userId: string): Promise<Memorial[]> {
  const { results } = await (await db())
    .prepare(`SELECT * FROM memorials WHERE owner_id = ?1 ORDER BY updated_at DESC`)
    .bind(userId)
    .all<MemorialRow>();
  return results.map(toMemorial);
}

/** Published memorial for visitors. Private memorials are link-only: the slug is the key. */
export async function getBySlug(slug: string): Promise<Memorial | null> {
  const r = await (await db()).prepare(`SELECT * FROM memorials WHERE slug = ?1`).bind(slug).first<MemorialRow>();
  if (!r) return null;
  if (r.status !== "published" && !(await canEdit(r))) return null;
  return toMemorial(r);
}

/** Everything the public memorial page needs, in one database round trip (the database sits far
 * from most visitors, so each separate query costs a few hundred milliseconds). Cached per request,
 * so the page and its metadata share it. Hidden guestbook and gift entries come back too, and are
 * dropped unless the visitor can edit. */
export const loadMemorialPage = cache(async (slug: string) => {
  const d = await db();
  const sub = `(SELECT id FROM memorials WHERE slug = ?1)`;
  const [m, media, guestbook, gifts] = await d.batch([
    d.prepare(`SELECT * FROM memorials WHERE slug = ?1`).bind(slug),
    d.prepare(`SELECT * FROM media WHERE memorial_id = ${sub} ORDER BY kind, position, created_at`).bind(slug),
    d.prepare(`SELECT id, name, message, hidden, created_at, audio_key FROM guestbook WHERE memorial_id = ${sub} ORDER BY created_at DESC LIMIT 200`).bind(slug),
    d.prepare(`SELECT id, kind, variant, giver_name, note, hidden, created_at, pos_x, pos_z, flip FROM gifts WHERE memorial_id = ${sub} ORDER BY created_at ASC LIMIT 400`).bind(slug),
  ]);
  const row = (m.results[0] as MemorialRow | undefined) ?? null;
  if (!row) return null;
  // anonymous visitors carry no session or draft cookie, so this costs nothing for them
  const owner = await canEdit(row);
  if (row.status !== "published" && !owner) return null;
  // taken down by an admin: gone for visitors, the owner still sees it with the reason
  if (row.removed_at && !owner) return null;
  return {
    memorial: toMemorial(row),
    owner,
    media: media.results as MediaRow[],
    guestbook: (guestbook.results as GuestEntry[]).filter((g) => owner || !g.hidden),
    gifts: (gifts.results as GiftRow[]).filter((g) => owner || !g.hidden),
  };
});

/* ---------- Media ---------- */

export async function listMedia(memorialId: string): Promise<MediaRow[]> {
  const { results } = await (await db())
    .prepare(`SELECT * FROM media WHERE memorial_id = ?1 ORDER BY kind, position, created_at`)
    .bind(memorialId)
    .all<MediaRow>();
  return results;
}

export async function addMedia(m: Omit<MediaRow, "position" | "caption"> & { caption?: string | null }): Promise<MediaRow> {
  const d = await db();
  const pos = await d.prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM media WHERE memorial_id = ?1 AND kind = ?2`).bind(m.memorial_id, m.kind).first<{ p: number }>();
  await d
    .prepare(
      `INSERT INTO media (id, memorial_id, kind, storage_key, mime, bytes, width, height, caption, position)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
    )
    .bind(m.id, m.memorial_id, m.kind, m.storage_key, m.mime, m.bytes, m.width, m.height, m.caption ?? null, pos?.p ?? 0)
    .run();
  if (m.kind === "photo") {
    await d.prepare(`UPDATE memorials SET hero_media_id = COALESCE(hero_media_id, ?2), updated_at = ?3 WHERE id = ?1`).bind(m.memorial_id, m.id, new Date().toISOString()).run();
  }
  return (await d.prepare(`SELECT * FROM media WHERE id = ?1`).bind(m.id).first<MediaRow>())!;
}

export async function removeMedia(memorialId: string, mediaId: string): Promise<void> {
  const d = await db();
  const row = await d.prepare(`SELECT * FROM media WHERE id = ?1 AND memorial_id = ?2`).bind(mediaId, memorialId).first<MediaRow>();
  if (!row) return;
  await deleteFile(row.storage_key);
  await d.prepare(`DELETE FROM media WHERE id = ?1`).bind(mediaId).run();
  await d
    .prepare(
      `UPDATE memorials SET hero_media_id = (SELECT id FROM media WHERE memorial_id = ?1 AND kind = 'photo' ORDER BY position LIMIT 1)
       WHERE id = ?1 AND (hero_media_id = ?2 OR hero_media_id IS NULL)`,
    )
    .bind(memorialId, mediaId)
    .run();
}

export async function setHero(memorialId: string, mediaId: string): Promise<void> {
  await (await db())
    .prepare(`UPDATE memorials SET hero_media_id = ?2 WHERE id = ?1 AND EXISTS (SELECT 1 FROM media WHERE id = ?2 AND memorial_id = ?1 AND kind = 'photo')`)
    .bind(memorialId, mediaId)
    .run();
}

/* ---------- Guestbook ---------- */

export type GuestEntry = { id: string; name: string; message: string; hidden: number; created_at: string; audio_key: string | null };

export async function listGuestbook(memorialId: string, includeHidden = false): Promise<GuestEntry[]> {
  const { results } = await (await db())
    .prepare(`SELECT id, name, message, hidden, created_at, audio_key FROM guestbook WHERE memorial_id = ?1 ${includeHidden ? "" : "AND hidden = 0"} ORDER BY created_at DESC LIMIT 200`)
    .bind(memorialId)
    .all<GuestEntry>();
  return results;
}

export async function addGuestEntry(memorialId: string, name: string, message: string, audioKey: string | null = null): Promise<void> {
  await (await db())
    .prepare(`INSERT INTO guestbook (id, memorial_id, name, message, audio_key) VALUES (?1, ?2, ?3, ?4, ?5)`)
    .bind(newId(), memorialId, name.trim().slice(0, LIMITS.guestName), message.trim().slice(0, LIMITS.guestMessage), audioKey)
    .run();
}

export async function setGuestHidden(memorialId: string, entryId: string, hidden: boolean): Promise<void> {
  await (await db()).prepare(`UPDATE guestbook SET hidden = ?3 WHERE id = ?2 AND memorial_id = ?1`).bind(memorialId, entryId, hidden ? 1 : 0).run();
}

export async function deleteGuestEntry(memorialId: string, entryId: string): Promise<void> {
  const d = await db();
  const row = await d.prepare(`SELECT audio_key FROM guestbook WHERE id = ?2 AND memorial_id = ?1`).bind(memorialId, entryId).first<{ audio_key: string | null }>();
  if (row?.audio_key) await deleteFile(row.audio_key);
  await d.prepare(`DELETE FROM guestbook WHERE id = ?2 AND memorial_id = ?1`).bind(memorialId, entryId).run();
}

/* ---------- Garden gifts ---------- */

export type GiftRow = { id: string; kind: string; variant: string | null; giver_name: string; note: string | null; hidden: number; created_at: string; pos_x: number | null; pos_z: number | null; flip: number };

export async function listGifts(memorialId: string, includeHidden = false): Promise<GiftRow[]> {
  const { results } = await (await db())
    .prepare(`SELECT id, kind, variant, giver_name, note, hidden, created_at, pos_x, pos_z, flip FROM gifts WHERE memorial_id = ?1 ${includeHidden ? "" : "AND hidden = 0"} ORDER BY created_at ASC LIMIT 400`)
    .bind(memorialId)
    .all<GiftRow>();
  return results;
}

export async function addGift(
  memorialId: string,
  g: { kind: string; variant: string | null; name: string; note: string | null; spot: { x: number; z: number } | null; flip: boolean },
): Promise<GiftRow> {
  const id = newId();
  const d = await db();
  await d
    .prepare(`INSERT INTO gifts (id, memorial_id, kind, variant, giver_name, note, pos_x, pos_z, flip) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`)
    .bind(id, memorialId, g.kind, g.variant, g.name, g.note, g.spot?.x ?? null, g.spot?.z ?? null, g.flip ? 1 : 0)
    .run();
  return (await d.prepare(`SELECT id, kind, variant, giver_name, note, hidden, created_at, pos_x, pos_z, flip FROM gifts WHERE id = ?1`).bind(id).first<GiftRow>())!;
}

export async function setGiftHidden(memorialId: string, giftId: string, hidden: boolean): Promise<void> {
  await (await db()).prepare(`UPDATE gifts SET hidden = ?3 WHERE id = ?2 AND memorial_id = ?1`).bind(memorialId, giftId, hidden ? 1 : 0).run();
}

export async function deleteGift(memorialId: string, giftId: string): Promise<void> {
  await (await db()).prepare(`DELETE FROM gifts WHERE id = ?2 AND memorial_id = ?1`).bind(memorialId, giftId).run();
}
