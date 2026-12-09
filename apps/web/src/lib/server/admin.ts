import "server-only";
import { db } from "./env";
import { newId } from "./crypto";

/* Everything the admin panel reads and changes. Callers must have passed requireAdmin(). */

export async function logAction(admin: string, action: string, target: string | null, detail?: string) {
  await (await db())
    .prepare(`INSERT INTO admin_log (id, admin_email, action, target, detail) VALUES (?1, ?2, ?3, ?4, ?5)`)
    .bind(newId(), admin, action, target, detail?.slice(0, 500) ?? null)
    .run();
}

export type AdminMemorial = {
  id: string;
  slug: string;
  pet_name: string;
  species: string | null;
  status: string;
  visibility: string;
  is_demo: number;
  reviewed_at: string | null;
  removed_at: string | null;
  removed_reason: string | null;
  ref_code: string | null;
  published_at: string | null;
  created_at: string;
  owner_email: string | null;
  photos: number;
  gifts: number;
  messages: number;
};

const MEMORIAL_SELECT = `
  SELECT m.id, m.slug, m.pet_name, m.species, m.status, m.visibility, m.is_demo, m.reviewed_at, m.removed_at,
         m.removed_reason, m.ref_code, m.published_at, m.created_at, u.email AS owner_email,
         (SELECT COUNT(*) FROM media x WHERE x.memorial_id = m.id AND x.kind = 'photo') AS photos,
         (SELECT COUNT(*) FROM gifts g WHERE g.memorial_id = m.id) AS gifts,
         (SELECT COUNT(*) FROM guestbook b WHERE b.memorial_id = m.id) AS messages
  FROM memorials m LEFT JOIN users u ON u.id = m.owner_id`;

export type MemorialFilter = "queue" | "published" | "drafts" | "removed" | "demo" | "all";

export async function listMemorials(filter: MemorialFilter, q = "", limit = 100): Promise<AdminMemorial[]> {
  const where: Record<MemorialFilter, string> = {
    queue: `m.status = 'published' AND m.reviewed_at IS NULL AND m.removed_at IS NULL AND m.is_demo = 0`,
    published: `m.status = 'published' AND m.removed_at IS NULL`,
    drafts: `m.status = 'draft'`,
    removed: `m.removed_at IS NOT NULL`,
    demo: `m.is_demo = 1`,
    all: `1 = 1`,
  };
  const search = q.trim() ? ` AND (m.pet_name LIKE ?2 OR m.slug LIKE ?2 OR u.email LIKE ?2)` : "";
  const order = filter === "queue" ? "m.published_at ASC" : "m.created_at DESC";
  const stmt = (await db()).prepare(`${MEMORIAL_SELECT} WHERE ${where[filter]}${search} ORDER BY ${order} LIMIT ?1`);
  const r = await (search ? stmt.bind(limit, `%${q.trim()}%`) : stmt.bind(limit)).all<AdminMemorial>();
  return r.results;
}

export async function counts() {
  const r = await (await db())
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM memorials WHERE status = 'published' AND reviewed_at IS NULL AND removed_at IS NULL AND is_demo = 0) AS queue,
        (SELECT COUNT(*) FROM memorials WHERE status = 'published' AND removed_at IS NULL) AS published,
        (SELECT COUNT(*) FROM memorials WHERE status = 'draft') AS drafts,
        (SELECT COUNT(*) FROM memorials WHERE removed_at IS NOT NULL) AS removed,
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM gifts) AS gifts,
        (SELECT COUNT(*) FROM guestbook) AS messages,
        (SELECT COUNT(*) FROM partners WHERE active = 1) AS partners`,
    )
    .first<Record<string, number>>();
  return r ?? {};
}

export async function setReviewed(id: string, reviewed: boolean) {
  await (await db()).prepare(`UPDATE memorials SET reviewed_at = ?2 WHERE id = ?1`).bind(id, reviewed ? new Date().toISOString() : null).run();
}

export async function setRemoved(id: string, reason: string | null) {
  await (await db())
    .prepare(`UPDATE memorials SET removed_at = ?2, removed_reason = ?3 WHERE id = ?1`)
    .bind(id, reason === null ? null : new Date().toISOString(), reason?.slice(0, 300) ?? null)
    .run();
}

export async function setDemo(id: string, demo: boolean) {
  await (await db()).prepare(`UPDATE memorials SET is_demo = ?2 WHERE id = ?1`).bind(id, demo ? 1 : 0).run();
}

/* ---------- messages ---------- */

export type AdminMessage = {
  kind: "guestbook" | "gift";
  id: string;
  memorial_id: string;
  slug: string;
  pet_name: string;
  name: string;
  text: string | null;
  has_audio: number;
  hidden: number;
  created_at: string;
};

export async function listMessages(filter: "recent" | "hidden", limit = 120): Promise<AdminMessage[]> {
  const hidden = filter === "hidden" ? 1 : 0;
  const r = await (await db())
    .prepare(
      `SELECT * FROM (
         SELECT 'guestbook' AS kind, b.id, b.memorial_id, m.slug, m.pet_name, b.name, b.message AS text,
                CASE WHEN b.audio_key IS NULL THEN 0 ELSE 1 END AS has_audio, b.hidden, b.created_at
         FROM guestbook b JOIN memorials m ON m.id = b.memorial_id WHERE b.hidden = ?1
         UNION ALL
         SELECT 'gift' AS kind, g.id, g.memorial_id, m.slug, m.pet_name, g.giver_name AS name, g.note AS text,
                0 AS has_audio, g.hidden, g.created_at
         FROM gifts g JOIN memorials m ON m.id = g.memorial_id WHERE g.hidden = ?1 AND (g.note IS NOT NULL OR ?1 = 1)
       ) ORDER BY created_at DESC LIMIT ?2`,
    )
    .bind(hidden, limit)
    .all<AdminMessage>();
  return r.results;
}

export async function setMessageHidden(kind: "guestbook" | "gift", id: string, hidden: boolean) {
  const table = kind === "gift" ? "gifts" : "guestbook";
  await (await db()).prepare(`UPDATE ${table} SET hidden = ?2 WHERE id = ?1`).bind(id, hidden ? 1 : 0).run();
}

export async function deleteMessage(kind: "guestbook" | "gift", id: string) {
  const table = kind === "gift" ? "gifts" : "guestbook";
  await (await db()).prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(id).run();
}

/* ---------- partners ---------- */

export type Partner = {
  id: string;
  name: string;
  code: string;
  email: string | null;
  kind: string | null;
  note: string | null;
  clicks: number;
  active: number;
  created_at: string;
  memorials: number;
  published: number;
};

export async function listPartners(): Promise<Partner[]> {
  const r = await (await db())
    .prepare(
      `SELECT p.*,
         (SELECT COUNT(*) FROM memorials m WHERE m.ref_code = p.code) AS memorials,
         (SELECT COUNT(*) FROM memorials m WHERE m.ref_code = p.code AND m.status = 'published') AS published
       FROM partners p ORDER BY p.created_at DESC`,
    )
    .all<Partner>();
  return r.results;
}

/** Codes are short, readable and safe in a URL: lowercase letters, digits and dashes. */
export function partnerCode(name: string) {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return `${base || "partner"}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function addPartner(p: { name: string; email: string | null; kind: string | null; note: string | null }) {
  const id = newId();
  const code = partnerCode(p.name);
  await (await db())
    .prepare(`INSERT INTO partners (id, name, code, email, kind, note) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`)
    .bind(id, p.name.slice(0, 100), code, p.email?.slice(0, 200) ?? null, p.kind?.slice(0, 40) ?? null, p.note?.slice(0, 500) ?? null)
    .run();
  return code;
}

export async function setPartnerActive(id: string, active: boolean) {
  await (await db()).prepare(`UPDATE partners SET active = ?2 WHERE id = ?1`).bind(id, active ? 1 : 0).run();
}

export async function partnerByCode(code: string) {
  return (await db()).prepare(`SELECT id, code FROM partners WHERE code = ?1 AND active = 1`).bind(code).first<{ id: string; code: string }>();
}

export async function countClick(id: string) {
  await (await db()).prepare(`UPDATE partners SET clicks = clicks + 1 WHERE id = ?1`).bind(id).run();
}

/* ---------- log and renewals ---------- */

export async function recentLog(limit = 60) {
  const r = await (await db())
    .prepare(`SELECT admin_email, action, target, detail, created_at FROM admin_log ORDER BY created_at DESC LIMIT ?1`)
    .bind(limit)
    .all<{ admin_email: string; action: string; target: string | null; detail: string | null; created_at: string }>();
  return r.results;
}

/** Published memorials whose garden closes within the next `days` days, with the owner's email. */
export async function renewalsDue(days = 45) {
  const until = new Date(Date.now() + days * 86400000).toISOString();
  const r = await (await db())
    .prepare(
      `SELECT m.id, m.slug, m.pet_name, m.garden_until, u.email FROM memorials m JOIN users u ON u.id = m.owner_id
       WHERE m.status = 'published' AND m.removed_at IS NULL AND m.garden_until IS NOT NULL
         AND m.garden_until > ?1 AND m.garden_until < ?2 ORDER BY m.garden_until`,
    )
    .bind(new Date().toISOString(), until)
    .all<{ id: string; slug: string; pet_name: string; garden_until: string; email: string }>();
  return r.results;
}
