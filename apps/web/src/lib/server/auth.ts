import "server-only";
import { cookies, headers } from "next/headers";
import { site } from "@/lib/site";
import { DAY, isoIn, newId, newSecret, sha256 } from "./crypto";
import { db, env } from "./env";

export const SESSION_COOKIE = "tw_session";
export const DRAFT_COOKIE = "tw_draft";
const SESSION_DAYS = 30;
const LINK_MINUTES = 30;

export type User = { id: string; email: string; name: string | null; session_created_at?: string };
/** Admin pages need a sign-in from the last 12 hours, not just any live session. */
const ADMIN_FRESH_MS = 12 * 3600 * 1000;

const cookieBase = { httpOnly: true, sameSite: "lax" as const, path: "/", secure: process.env.NODE_ENV === "production" };

/** The signed-in user, or null. */
export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await (await db())
    .prepare(
      `SELECT u.id, u.email, u.name, s.created_at AS session_created_at FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?1 AND s.expires_at > ?2`,
    )
    .bind(await sha256(token), new Date().toISOString())
    .first<User>();
  return row ?? null;
}

/** Admins are listed in the admins table (never in code), so access can change without a deploy. */
export async function isAdminEmail(email: string): Promise<boolean> {
  const row = await (await db()).prepare(`SELECT 1 AS ok FROM admins WHERE email = ?1`).bind(email.toLowerCase()).first<{ ok: number }>();
  return !!row;
}

/** The signed-in admin, or null. Rechecked on every request: removing the row ends access at once. */
export async function requireAdmin(): Promise<User | null> {
  const u = await currentUser();
  if (!u || !(await isAdminEmail(u.email))) return null;
  const started = u.session_created_at ? Date.parse(u.session_created_at) : 0;
  if (!started || Date.now() - started > ADMIN_FRESH_MS) return null;
  return u;
}

/** The secret that lets an anonymous browser keep editing the drafts it started. */
export async function draftKey(create = false): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(DRAFT_COOKIE)?.value;
  if (existing || !create) return existing ?? null;
  const key = newSecret();
  jar.set(DRAFT_COOKIE, key, { ...cookieBase, maxAge: SESSION_DAYS * 24 * 3600 });
  return key;
}

/** Rejects cross-site form posts: the Origin header must match this site. */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return true; // same-origin fetches from older browsers may omit it
  const host = h.get("x-forwarded-host") ?? h.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Creates a one-time sign-in link. In demo mode (no email provider yet) the link is returned
 * so the page can show it; with RESEND_API_KEY set it is emailed instead.
 */
export async function requestLoginLink(email: string, nextPath: string, origin: string): Promise<{ sent: boolean; demoLink?: string }> {
  const d = await db();
  const recent = await d
    .prepare(`SELECT COUNT(*) AS n FROM login_tokens WHERE email = ?1 AND created_at > ?2`)
    .bind(email, new Date(Date.now() - 60 * 60 * 1000).toISOString())
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= 5) throw new Error("rate");

  const e = await env();
  // an admin's link is only ever emailed, never shown on screen, even before email is set up
  const admin = await isAdminEmail(email);
  if (admin && !e.RESEND_API_KEY && !(process.env.NODE_ENV !== "production" && e.ADMIN_DEV_LINKS === "1")) throw new Error("admin-email");

  const token = newSecret();
  await d
    .prepare(`INSERT INTO login_tokens (token_hash, email, next_path, expires_at) VALUES (?1, ?2, ?3, ?4)`)
    .bind(await sha256(token), email, safeNext(nextPath), isoIn(LINK_MINUTES * 60 * 1000))
    .run();
  const link = `${origin}/auth/verify?token=${encodeURIComponent(token)}`;

  if (e.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${e.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        // until talewood.com is verified with Resend, its shared sender can mail the account owner
        from: e.EMAIL_FROM ?? `${site.name} <onboarding@resend.dev>`,
        to: email,
        subject: `Your sign-in link for ${site.name}`,
        text: `Here is your link to continue on ${site.name}. It works once and for ${LINK_MINUTES} minutes.\n\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
      }),
    });
    if (!res.ok) throw new Error(`email ${res.status}`);
    return { sent: true };
  }
  return { sent: false, demoLink: link };
}

/** Uses a sign-in link: creates the account if needed, starts a session, claims this browser's drafts. */
export async function consumeLoginLink(token: string): Promise<{ ok: true; next: string } | { ok: false }> {
  const d = await db();
  const hash = await sha256(token);
  const now = new Date().toISOString();
  const row = await d
    .prepare(`SELECT email, next_path FROM login_tokens WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2`)
    .bind(hash, now)
    .first<{ email: string; next_path: string | null }>();
  if (!row) return { ok: false };
  await d.prepare(`UPDATE login_tokens SET used_at = ?2 WHERE token_hash = ?1`).bind(hash, now).run();

  let user = await d.prepare(`SELECT id FROM users WHERE email = ?1`).bind(row.email).first<{ id: string }>();
  if (!user) {
    user = { id: newId() };
    await d.prepare(`INSERT INTO users (id, email) VALUES (?1, ?2)`).bind(user.id, row.email).run();
  }

  const session = newSecret();
  await d
    .prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)`)
    .bind(await sha256(session), user.id, isoIn(SESSION_DAYS * DAY))
    .run();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, session, { ...cookieBase, maxAge: SESSION_DAYS * 24 * 3600 });

  const draft = jar.get(DRAFT_COOKIE)?.value;
  if (draft) {
    await d
      .prepare(`UPDATE memorials SET owner_id = ?1 WHERE owner_id IS NULL AND draft_key_hash = ?2`)
      .bind(user.id, await sha256(draft))
      .run();
  }
  return { ok: true, next: safeNext(row.next_path ?? "/account") };
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await (await db()).prepare(`DELETE FROM sessions WHERE token_hash = ?1`).bind(await sha256(token)).run();
  jar.delete(SESSION_COOKIE);
}

/** Only allow redirects to paths on this site. */
export function safeNext(path: string | null | undefined): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return "/account";
  return path;
}
