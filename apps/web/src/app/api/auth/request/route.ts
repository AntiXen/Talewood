import { z } from "zod";
import { requestLoginLink } from "@/lib/server/auth";
import { fail, json, mutation, readJson } from "@/lib/server/http";

const schema = z.object({ email: z.email().max(254), next: z.string().max(200).optional() });

export const POST = mutation(async (req: Request) => {
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Please check the email address and try again.");
  const origin = new URL(req.url).origin;
  try {
    const r = await requestLoginLink(parsed.data.email.toLowerCase(), parsed.data.next ?? "/account", origin);
    return json({ ok: true, sent: r.sent, demoLink: r.demoLink });
  } catch (e) {
    if (e instanceof Error && e.message === "admin-email")
      return fail("This account signs in by email only, and sign-in email is not switched on yet. Ask the site owner to add the Resend key.", 403);
    if (e instanceof Error && e.message === "rate") return fail("We have sent a few links already. Please use the latest one, or wait an hour.", 429);
    throw e;
  }
});
