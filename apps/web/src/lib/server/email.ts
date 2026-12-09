import "server-only";
import { site } from "@/lib/site";
import { env } from "./env";

/** Sends a plain email through Resend. Returns false when email is not set up yet. */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const e = await env();
  if (!e.RESEND_API_KEY) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${e.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: e.EMAIL_FROM ?? `${site.name} <onboarding@resend.dev>`, to, subject, text }),
  });
  if (!res.ok) throw new Error(`email ${res.status}`);
  return true;
}
