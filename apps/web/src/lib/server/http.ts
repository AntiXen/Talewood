import "server-only";
import { NextResponse } from "next/server";
import { sameOrigin } from "./auth";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
export const fail = (message: string, status = 400) => json({ error: message }, status);

/** Wraps a mutating handler: same-origin check and calm error messages. */
export function mutation<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    if (!(await sameOrigin())) return fail("This request came from another site.", 403);
    try {
      return await fn(...args);
    } catch (err) {
      console.error("request failed", err);
      return fail("Something went wrong on our side. Please try again in a moment.", 500);
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
