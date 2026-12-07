import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { pageMetadata } from "@/lib/seo";
import { AppShell, primaryBtn } from "@/components/app/form";
import { formatDate } from "@/lib/client/api";
import { currentUser } from "@/lib/server/auth";
import { listMine } from "@/lib/server/memorials";
import { SignOutButton } from "./sign-out";

export const metadata = pageMetadata({ title: "Your memorials", description: "Your Talewood memorials.", path: "/account", noindex: true });

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const memorials = await listMine(user.id);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-5 text-ink md:display-4">Your memorials</h1>
          <p className="mt-2 body-6 text-muted">Signed in as {user.email}</p>
        </div>
        <Link href="/create" className={primaryBtn}>
          <Plus aria-hidden className="h-4 w-4" />
          New memorial
        </Link>
      </div>

      {memorials.length ? (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {memorials.map((m) => (
            <li key={m.id} className="rounded-3xl border border-line bg-surface p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="display-5 text-ink">{m.pet_name || "Untitled"}</h2>
                <span className="rounded-full bg-sage-soft px-3 py-1 caption-3 text-ink">
                  {m.status === "draft" ? "Draft" : m.visibility === "public" ? "Public" : "Link only"}
                </span>
              </div>
              <p className="mt-2 caption-2 text-muted">Last changed {formatDate(m.updated_at.slice(0, 10))}</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href={`/create/${m.id}`} className="rounded-full bg-ink px-4 py-2 button-sm text-cream">
                  Edit
                </Link>
                <Link href={`/m/${m.slug}`} className="rounded-full border border-line px-4 py-2 button-sm text-ink hover:bg-sage-soft">
                  {m.status === "draft" ? "Preview" : "View"}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-10 rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="title-2 text-ink">No memorials yet</p>
          <p className="mt-2 body-6 text-muted">When you are ready, it takes about two minutes to begin.</p>
          <Link href="/create" className={`${primaryBtn} mt-6`}>
            Begin a memorial
          </Link>
        </div>
      )}

      <div className="mt-16 border-t border-line pt-6">
        <SignOutButton />
      </div>
    </AppShell>
  );
}
