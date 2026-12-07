import { signOut } from "@/lib/server/auth";
import { json, mutation } from "@/lib/server/http";

export const POST = mutation(async () => {
  await signOut();
  return json({ ok: true });
});
