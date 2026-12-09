"use server";

/* Admin actions. Each one checks the admin again (server actions are public endpoints), records
   itself in the admin log, and refreshes the panel. Next.js already rejects cross-site posts. */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import * as A from "@/lib/server/admin";
import { sendEmail } from "@/lib/server/email";
import { site } from "@/lib/site";

async function admin() {
  const a = await requireAdmin();
  if (!a) throw new Error("Not allowed");
  return a.email;
}
const id = z.string().min(1).max(64);
const done = () => revalidatePath("/admin");

export async function reviewMemorial(form: FormData) {
  const who = await admin();
  const m = id.parse(form.get("id"));
  const on = form.get("on") === "1";
  await A.setReviewed(m, on);
  await A.logAction(who, on ? "memorial.reviewed" : "memorial.unreviewed", m);
  done();
}

export async function removeMemorial(form: FormData) {
  const who = await admin();
  const m = id.parse(form.get("id"));
  const reason = z.string().trim().min(3).max(300).parse(form.get("reason"));
  await A.setRemoved(m, reason);
  await A.logAction(who, "memorial.removed", m, reason);
  done();
}

export async function restoreMemorial(form: FormData) {
  const who = await admin();
  const m = id.parse(form.get("id"));
  await A.setRemoved(m, null);
  await A.logAction(who, "memorial.restored", m);
  done();
}

export async function toggleDemo(form: FormData) {
  const who = await admin();
  const m = id.parse(form.get("id"));
  const on = form.get("on") === "1";
  await A.setDemo(m, on);
  await A.logAction(who, on ? "memorial.demo_on" : "memorial.demo_off", m);
  done();
}

const kind = z.enum(["guestbook", "gift"]);

export async function hideMessage(form: FormData) {
  const who = await admin();
  const k = kind.parse(form.get("kind"));
  const m = id.parse(form.get("id"));
  const on = form.get("on") === "1";
  await A.setMessageHidden(k, m, on);
  await A.logAction(who, on ? `${k}.hidden` : `${k}.shown`, m);
  done();
}

export async function deleteMessage(form: FormData) {
  const who = await admin();
  const k = kind.parse(form.get("kind"));
  const m = id.parse(form.get("id"));
  await A.deleteMessage(k, m);
  await A.logAction(who, `${k}.deleted`, m);
  done();
}

export async function addPartner(form: FormData) {
  const who = await admin();
  const p = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.union([z.email().max(200), z.literal("")]),
      kind: z.string().trim().max(40),
      note: z.string().trim().max(500),
    })
    .parse({ name: form.get("name"), email: form.get("email") ?? "", kind: form.get("kind") ?? "", note: form.get("note") ?? "" });
  const code = await A.addPartner({ name: p.name, email: p.email || null, kind: p.kind || null, note: p.note || null });
  await A.logAction(who, "partner.added", code, p.name);
  done();
}

export async function togglePartner(form: FormData) {
  const who = await admin();
  const m = id.parse(form.get("id"));
  const on = form.get("on") === "1";
  await A.setPartnerActive(m, on);
  await A.logAction(who, on ? "partner.activated" : "partner.paused", m);
  done();
}

/** Emails every owner whose garden closes within 45 days. Safe to run again: it only reminds. */
export async function sendRenewalReminders() {
  const who = await admin();
  const due = await A.renewalsDue(45);
  let sent = 0;
  for (const r of due) {
    const date = new Date(r.garden_until).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    const ok = await sendEmail(
      r.email,
      `${r.pet_name}'s garden stays open until ${date}`,
      `Hello,\n\n${r.pet_name}'s memorial garden on ${site.name} is open until ${date}. If you would like to keep it open, you can renew from your memorials page:\n\n${site.url}/account\n\nThe memorial page itself stays online either way.\n\nWith care,\n${site.name}`,
    );
    if (!ok) throw new Error("Email is not set up yet");
    sent++;
  }
  await A.logAction(who, "renewals.reminded", null, `${sent} sent`);
  done();
}
