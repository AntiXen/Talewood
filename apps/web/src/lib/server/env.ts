import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/* Minimal shapes of the Cloudflare bindings this app uses. */
export type D1Result<T> = { results: T[]; success: boolean; meta: { changes?: number; last_row_id?: number } };
export type D1Stmt = {
  bind(...values: unknown[]): D1Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
};
export type D1 = { prepare(sql: string): D1Stmt; batch(stmts: D1Stmt[]): Promise<D1Result<unknown>[]> };
export type R2Object = { body: ReadableStream; httpMetadata?: { contentType?: string }; size: number };
export type R2 = {
  put(key: string, value: ArrayBuffer | Uint8Array, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<R2Object | null>;
  delete(key: string): Promise<void>;
};

export type AppEnv = { DB: D1; MEDIA?: R2; RESEND_API_KEY?: string; EMAIL_FROM?: string; ADMIN_DEV_LINKS?: string };

/** Cloudflare bindings for the current request (works in `next dev` through the OpenNext dev proxy). */
export async function env(): Promise<AppEnv> {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as AppEnv;
  if (!e.DB) throw new Error("The DB binding is missing. Check wrangler.jsonc.");
  return e;
}

export async function db(): Promise<D1> {
  return (await env()).DB;
}
