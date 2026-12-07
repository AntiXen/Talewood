"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="body-5 text-muted underline underline-offset-4 hover:text-ink"
      onClick={async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
