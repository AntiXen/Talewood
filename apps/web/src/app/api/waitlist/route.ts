import { NextResponse } from "next/server";
import { z } from "zod";
import { saveWaitlistEntry } from "@/lib/waitlist-store";

const schema = z.object({
  email: z.email().max(254),
  kind: z.enum(["family", "partner"]).default("family"),
  source: z.string().max(200).default("/"),
  petName: z.string().trim().max(80).optional(),
  organization: z.string().trim().max(120).optional(),
  website: z.string().trim().max(200).optional(),
  company: z.string().optional(), // honeypot: real people never fill this
});

// Very small in-memory rate limit per IP. Good enough for a waitlist; the API replaces it later.
const hits = new Map<string, { n: number; t: number }>();

export async function POST(req: Request) {
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const h = hits.get(ip);
  if (h && now - h.t < 60_000 && h.n >= 5) {
    return NextResponse.json({ error: "Too many tries. Please wait a minute and try again." }, { status: 429 });
  }
  hits.set(ip, h && now - h.t < 60_000 ? { n: h.n + 1, t: h.t } : { n: 1, t: now });

  let data: z.infer<typeof schema>;
  try {
    data = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Please check the email address and try again." }, { status: 400 });
  }
  if (data.company) return NextResponse.json({ ok: true }); // bot, ignore quietly

  try {
    await saveWaitlistEntry({
      email: data.email.toLowerCase(),
      kind: data.kind,
      source: data.source,
      petName: data.petName || undefined,
      organization: data.organization || undefined,
      website: data.website || undefined,
      country: req.headers.get("cf-ipcountry") ?? undefined,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("waitlist save failed", err);
    return NextResponse.json({ error: "We could not save this right now. Please try again in a few minutes." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
