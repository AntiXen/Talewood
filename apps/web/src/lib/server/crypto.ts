import "server-only";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** Random id made of unambiguous lowercase letters and digits. */
export function newId(length = 16): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

/** 32 random bytes as URL safe base64: for login links, sessions and draft keys. */
export function newSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 hex. Secrets are only ever stored hashed. */
export async function sha256(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** "Biscuit Bear" -> "biscuit-bear-x7k2" (short random tail keeps slugs unique and unguessable). */
export function slugFor(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "memorial"}-${newId(6)}`;
}

export const isoIn = (ms: number) => new Date(Date.now() + ms).toISOString();
export const DAY = 24 * 60 * 60 * 1000;
