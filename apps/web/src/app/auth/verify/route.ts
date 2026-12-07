import { NextResponse } from "next/server";
import { consumeLoginLink } from "@/lib/server/auth";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const result = token ? await consumeLoginLink(token) : { ok: false as const };
  if (!result.ok) return NextResponse.redirect(new URL("/login?expired=1", url.origin));
  return NextResponse.redirect(new URL(result.next, url.origin));
}
