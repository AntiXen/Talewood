import { NextResponse } from "next/server";
import { countClick, partnerByCode } from "@/lib/server/admin";
import { REF_COOKIE } from "@/lib/server/memorials";

/** A partner's link: remembers who sent the family for 60 days, then shows the home page. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const url = new URL(req.url);
  const res = NextResponse.redirect(new URL("/", url.origin), 302);
  if (!/^[a-z0-9-]{3,40}$/.test(code)) return res;
  const p = await partnerByCode(code);
  if (!p) return res;
  await countClick(p.id);
  res.cookies.set(REF_COOKIE, p.code, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 24 * 3600, secure: url.protocol === "https:" });
  return res;
}
