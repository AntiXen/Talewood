import Link from "next/link";
import { redirect } from "next/navigation";
import { DownloadSimple, Plus } from "@phosphor-icons/react/dist/ssr";
import { pageMetadata } from "@/lib/seo";
import { AppShell, primaryBtn } from "@/components/app/form";
import { formatDate } from "@/lib/client/api";
import { currentUser, isAdminEmail } from "@/lib/server/auth";
import { listMine } from "@/lib/server/memorials";
import { SignOutButton } from "./sign-out";

export const metadata = pageMetadata({ title: "Your memorials", description: "Your Talewood memorials.", path: "/account", noindex: true });

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const [memorials, admin] = await Promise.all([listMine(user.id), isAdminEmail(user.email)]);
  const now = Date.now();
  const daysLeft = (until: string | null) => (until ? Math.ceil((new Date(until).getTime() - now) / 86400000) : null);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-5 text-ink md:display-4">Your memorials</h1>
          <p className="mt-2 body-6 text-muted">
            Signed in as {user.email}
            {admin ? (
              <>
                {" · "}
                <Link href="/admin" className="text-ink underline underline-offset-4">
                  Admin panel
                </Link>
              </>
            ) : null}
          </p>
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
              {m.removed_at ? (
                <p className="mt-3 rounded-2xl bg-[#fbe7e5] px-3 py-2 caption-2 text-ink">
                  Taken down by Talewood: {m.removed_reason}. Write to us if you think this is a mistake.
                </p>
              ) : null}
              {(() => {
                const left = daysLeft(m.garden_until);
                if (m.status !== "published" || left === null) return null;
                const soon = left <= 60;
                return (
                  <div className={`mt-4 rounded-2xl px-4 py-3 ${soon ? "border border-[#e3b25c] bg-[#fdf3df]" : "bg-paper"}`}>
                    <p className="caption-1 text-ink">
                      {left <= 0 ? "The garden has closed" : `Garden open until ${formatDate(m.garden_until!.slice(0, 10))}`}
                    </p>
                    <p className="caption-2 text-muted">
                      {left <= 0
                        ? "Everything is kept safe for 90 days. Renew to open it again."
                        : soon
                          ? `${left} days left. Renewing adds five more years for $29.`
                          : "Renewing later adds five more years for $29."}
                    </p>
                    {soon ? (
                      <button type="button" disabled title="Renewal opens when payments go live" className="mt-2 rounded-full bg-ink px-4 py-2 button-sm text-cream opacity-50">
                        Renew for five years
                      </button>
                    ) : null}
                  </div>
                );
              })()}
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href={`/create/${m.id}`} className="rounded-full bg-ink px-4 py-2 button-sm text-cream">
                  Edit
                </Link>
                <Link href={`/m/${m.slug}`} className="rounded-full border border-line px-4 py-2 button-sm text-ink hover:bg-sage-soft">
                  {m.status === "draft" ? "Preview" : "View"}
                </Link>
                <a
                  href={`/api/memorials/${m.id}/export`}
                  download
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 button-sm text-ink hover:bg-sage-soft"
                >
                  <DownloadSimple aria-hidden className="h-4 w-4" />
                  Download everything
                </a>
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
