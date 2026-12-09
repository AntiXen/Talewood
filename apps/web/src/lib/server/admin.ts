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

/* ---------- statistics ---------- */

export type Stats = {
  users: number; users7: number; users30: number;
  memorials: number; published: number; drafts: number; memorials30: number;
  leads: number; leadsFamily: number; leadsPartner: number; leads30: number;
  revenue: number; revenueMonth: number; revenuePrevMonth: number; orders: number; refunds: number; paidMemorials: number;
  byProduct: { product: string; n: number; cents: number }[];
  gifts: number; gifts7: number; messages: number; partnerClicks: number; partnerMemorials: number; hereNow: number;
  daily: { day: string; users: number; memorials: number; gifts: number; cents: number }[];
  recentUsers: { email: string; created_at: string; memorials: number }[];
  recentLeads: { email: string; kind: string; pet_name: string | null; organization: string | null; created_at: string }[];
};

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

/** Everything on the overview, in one round trip. Example memorials are left out of every figure. */
export async function stats(): Promise<Stats> {
  const d = await db();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const prevMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString();
  const d7 = daysAgo(7), d30 = daysAgo(30), since = daysAgo(29).slice(0, 10);
  const net = `SUM(CASE WHEN status = 'paid' THEN amount_cents ELSE 0 END)`;
  const [head, products, daily, users, leads] = await d.batch([
    d.prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM users WHERE created_at > ?1) AS users7,
        (SELECT COUNT(*) FROM users WHERE created_at > ?2) AS users30,
        (SELECT COUNT(*) FROM memorials WHERE is_demo = 0) AS memorials,
        (SELECT COUNT(*) FROM memorials WHERE is_demo = 0 AND status = 'published' AND removed_at IS NULL) AS published,
        (SELECT COUNT(*) FROM memorials WHERE is_demo = 0 AND status = 'draft') AS drafts,
        (SELECT COUNT(*) FROM memorials WHERE is_demo = 0 AND created_at > ?2) AS memorials30,
        (SELECT COUNT(*) FROM waitlist) AS leads,
        (SELECT COUNT(*) FROM waitlist WHERE kind = 'family') AS leadsFamily,
        (SELECT COUNT(*) FROM waitlist WHERE kind = 'partner') AS leadsPartner,
        (SELECT COUNT(*) FROM waitlist WHERE created_at > ?2) AS leads30,
        (SELECT COALESCE(${net}, 0) FROM orders) AS revenue,
        (SELECT COALESCE(${net}, 0) FROM orders WHERE created_at >= ?3) AS revenueMonth,
        (SELECT COALESCE(${net}, 0) FROM orders WHERE created_at >= ?4 AND created_at < ?3) AS revenuePrevMonth,
        (SELECT COUNT(*) FROM orders WHERE status = 'paid') AS orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'refunded') AS refunds,
        (SELECT COUNT(DISTINCT memorial_id) FROM orders WHERE status = 'paid' AND memorial_id IS NOT NULL) AS paidMemorials,
        (SELECT COUNT(*) FROM gifts g JOIN memorials m ON m.id = g.memorial_id WHERE m.is_demo = 0) AS gifts,
        (SELECT COUNT(*) FROM gifts g JOIN memorials m ON m.id = g.memorial_id WHERE m.is_demo = 0 AND g.created_at > ?1) AS gifts7,
        (SELECT COUNT(*) FROM guestbook g JOIN memorials m ON m.id = g.memorial_id WHERE m.is_demo = 0) AS messages,
        (SELECT COALESCE(SUM(clicks), 0) FROM partners) AS partnerClicks,
        (SELECT COUNT(*) FROM memorials WHERE ref_code IS NOT NULL AND is_demo = 0) AS partnerMemorials,
        (SELECT COUNT(*) FROM presence WHERE seen_at > ?5) AS hereNow`,
    ).bind(d7, d30, monthStart, prevMonthStart, Date.now() - 60000),
    d.prepare(`SELECT product, COUNT(*) AS n, ${net} AS cents FROM orders WHERE status = 'paid' GROUP BY product ORDER BY cents DESC`),
    d.prepare(
      `SELECT day, SUM(u) AS users, SUM(m) AS memorials, SUM(g) AS gifts, SUM(c) AS cents FROM (
         SELECT substr(created_at, 1, 10) AS day, 1 AS u, 0 AS m, 0 AS g, 0 AS c FROM users WHERE created_at >= ?1
         UNION ALL SELECT substr(created_at, 1, 10), 0, 1, 0, 0 FROM memorials WHERE created_at >= ?1 AND is_demo = 0
         UNION ALL SELECT substr(g.created_at, 1, 10), 0, 0, 1, 0 FROM gifts g JOIN memorials m ON m.id = g.memorial_id WHERE g.created_at >= ?1 AND m.is_demo = 0
         UNION ALL SELECT substr(created_at, 1, 10), 0, 0, 0, amount_cents FROM orders WHERE created_at >= ?1 AND status = 'paid'
       ) GROUP BY day`,
    ).bind(since),
    d.prepare(`SELECT u.email, u.created_at, (SELECT COUNT(*) FROM memorials m WHERE m.owner_id = u.id) AS memorials FROM users u ORDER BY u.created_at DESC LIMIT 8`),
    d.prepare(`SELECT email, kind, pet_name, organization, created_at FROM waitlist ORDER BY created_at DESC LIMIT 8`),
  ]);
  const h = (head.results[0] ?? {}) as Record<string, number>;
  const byDay = new Map((daily.results as Stats["daily"]).map((r) => [r.day, r]));
  const series: Stats["daily"] = [];
  for (let i = 29; i >= 0; i--) {
    const day = daysAgo(i).slice(0, 10);
    const r = byDay.get(day);
    series.push({ day, users: r?.users ?? 0, memorials: r?.memorials ?? 0, gifts: r?.gifts ?? 0, cents: r?.cents ?? 0 });
  }
  return {
    ...(h as unknown as Omit<Stats, "byProduct" | "daily" | "recentUsers" | "recentLeads">),
    byProduct: products.results as Stats["byProduct"],
    daily: series,
    recentUsers: users.results as Stats["recentUsers"],
    recentLeads: leads.results as Stats["recentLeads"],
  };
}

/* ---------- people and CSV ---------- */

export type AdminUser = { id: string; email: string; name: string | null; created_at: string; memorials: number; published: number; last_seen: string | null };

export async function listUsers(q = "", limit = 300): Promise<AdminUser[]> {
  const { results } = await (await db())
    .prepare(
      `SELECT u.id, u.email, u.name, u.created_at,
        (SELECT COUNT(*) FROM memorials m WHERE m.owner_id = u.id) AS memorials,
        (SELECT COUNT(*) FROM memorials m WHERE m.owner_id = u.id AND m.status = 'published') AS published,
        (SELECT MAX(s.created_at) FROM sessions s WHERE s.user_id = u.id) AS last_seen
       FROM users u WHERE ?1 = '' OR u.email LIKE '%' || ?1 || '%' ORDER BY u.created_at DESC LIMIT ?2`,
    )
    .bind(q.trim().toLowerCase(), limit)
    .all<AdminUser>();
  return results;
}

export type Lead = { id: number; email: string; kind: string; source: string | null; pet_name: string | null; organization: string | null; website: string | null; country: string | null; created_at: string };

export async function listLeads(kind: "all" | "family" | "partner" = "all", limit = 300): Promise<Lead[]> {
  const { results } = await (await db())
    .prepare(`SELECT * FROM waitlist WHERE ?1 = 'all' OR kind = ?1 ORDER BY created_at DESC LIMIT ?2`)
    .bind(kind, limit)
    .all<Lead>();
  return results;
}

export type ExportKind = "users" | "leads" | "memorials" | "orders";

/** Rows for a CSV download. Capped, so a big table never runs the worker out of memory. */
export async function exportRows(kind: ExportKind): Promise<Record<string, unknown>[]> {
  const d = await db();
  const sql: Record<ExportKind, string> = {
    users: `SELECT u.email, u.name, u.created_at AS joined, (SELECT COUNT(*) FROM memorials m WHERE m.owner_id = u.id) AS memorials FROM users u ORDER BY u.created_at DESC LIMIT 20000`,
    leads: `SELECT email, kind, source, pet_name, organization, website, country, created_at FROM waitlist ORDER BY created_at DESC LIMIT 20000`,
    memorials: `SELECT m.slug, m.pet_name, m.species, m.status, m.visibility, u.email AS owner, m.ref_code AS partner, m.created_at, m.published_at, m.garden_until, m.removed_at,
      (SELECT COUNT(*) FROM gifts g WHERE g.memorial_id = m.id) AS gifts FROM memorials m LEFT JOIN users u ON u.id = m.owner_id WHERE m.is_demo = 0 ORDER BY m.created_at DESC LIMIT 20000`,
    orders: `SELECT created_at, provider, provider_ref, email, product, plan, amount_cents / 100.0 AS amount, currency, status, ref_code AS partner FROM orders ORDER BY created_at DESC LIMIT 20000`,
  };
  return (await d.prepare(sql[kind]).all<Record<string, unknown>>()).results;
}
