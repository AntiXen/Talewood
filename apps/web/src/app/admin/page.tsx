import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser, isAdminEmail, requireAdmin } from "@/lib/server/auth";
import * as A from "@/lib/server/admin";
import { site } from "@/lib/site";
import {
  addPartner,
  deleteMessage,
  hideMessage,
  removeMemorial,
  restoreMemorial,
  reviewMemorial,
  sendRenewalReminders,
  toggleDemo,
  togglePartner,
} from "./actions";
import { CopyLink } from "./copy-link";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string; f?: string; q?: string }> };

const TABS = [
  ["overview", "Overview"],
  ["queue", "Review queue"],
  ["memorials", "Memorials"],
  ["messages", "Messages"],
  ["partners", "Partners"],
  ["log", "Activity"],
] as const;

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

const btn = "inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 button-sm text-ink transition-colors hover:bg-sage-soft focus-visible:outline-2 focus-visible:outline-ink";
const btnDark = "inline-flex h-9 items-center rounded-full bg-ink px-3.5 button-sm text-cream transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const input = "h-10 rounded-xl border border-line bg-white px-3 body-6 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-ink";

export default async function AdminPage({ searchParams }: Props) {
  const admin = await requireAdmin();
  if (!admin) {
    const u = await currentUser();
    // an admin whose sign-in is older than 12 hours signs in again; anyone else sees nothing here
    if (!u) redirect("/login?next=/admin");
    if (await isAdminEmail(u.email)) redirect("/login?next=/admin&fresh=1");
    notFound();
  }
  const sp = await searchParams;
  const tab = TABS.some(([t]) => t === sp.tab) ? sp.tab! : "overview";
  const c = await A.counts();

  return (
    <div className="min-h-[100svh] bg-paper px-4 pb-24 pt-24 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="caption-3 uppercase tracking-[0.2em] text-muted">{site.name}</p>
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-medium text-ink">Admin</h1>
          </div>
          <p className="caption-2 text-muted">Signed in as {admin.email}</p>
        </div>

        <nav aria-label="Admin sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]">
          {TABS.map(([t, label]) => (
            <Link
              key={t}
              href={`/admin?tab=${t}`}
              aria-current={tab === t ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 body-5 transition-colors ${tab === t ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {label}
              {t === "queue" && c.queue ? <span className="ml-1.5 rounded-full bg-ink px-1.5 py-0.5 caption-3 text-cream">{c.queue}</span> : null}
            </Link>
          ))}
        </nav>

        <div className="mt-8">
          {tab === "overview" ? <Overview c={c} /> : null}
          {tab === "queue" ? <MemorialList filter="queue" q="" /> : null}
          {tab === "memorials" ? <MemorialList filter={(["published", "drafts", "removed", "demo", "all"].includes(sp.f ?? "") ? sp.f : "published") as A.MemorialFilter} q={sp.q ?? ""} showFilters /> : null}
          {tab === "messages" ? <Messages filter={sp.f === "hidden" ? "hidden" : "recent"} /> : null}
          {tab === "partners" ? <Partners /> : null}
          {tab === "log" ? <Log /> : null}
        </div>
      </div>
    </div>
  );
}

async function Overview({ c }: { c: Record<string, number> }) {
  const due = await A.renewalsDue(45);
  const stats: [string, number, string][] = [
    ["Waiting for review", c.queue ?? 0, "/admin?tab=queue"],
    ["Published memorials", c.published ?? 0, "/admin?tab=memorials&f=published"],
    ["Drafts", c.drafts ?? 0, "/admin?tab=memorials&f=drafts"],
    ["Taken down", c.removed ?? 0, "/admin?tab=memorials&f=removed"],
    ["Accounts", c.users ?? 0, "/admin?tab=memorials&f=all"],
    ["Gifts left", c.gifts ?? 0, "/admin?tab=messages"],
    ["Guestbook entries", c.messages ?? 0, "/admin?tab=messages"],
    ["Active partners", c.partners ?? 0, "/admin?tab=partners"],
  ];
  return (
    <div className="space-y-10">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, n, href]) => (
          <li key={label}>
            <Link href={href} className="block rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-white">
              <p className="font-[family-name:var(--font-display)] text-3xl text-ink tabular-nums">{n}</p>
              <p className="mt-1 caption-2 text-muted">{label}</p>
            </Link>
          </li>
        ))}
      </ul>
      <section className="rounded-3xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="title-2 text-ink">Renewals in the next 45 days</h2>
            <p className="caption-2 text-muted">Owners get one plain reminder email. Nothing is charged from here.</p>
          </div>
          {due.length ? (
            <form action={sendRenewalReminders}>
              <button className={btnDark}>Send {due.length} reminder{due.length === 1 ? "" : "s"}</button>
            </form>
          ) : null}
        </div>
        {due.length ? (
          <ul className="mt-4 divide-y divide-line">
            {due.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-3 body-6">
                <Link href={`/m/${r.slug}`} className="text-ink underline-offset-4 hover:underline">
                  {r.pet_name}
                </Link>
                <span className="text-muted">
                  {r.email} · closes {when(r.garden_until)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 body-6 text-muted">No gardens close in the next 45 days.</p>
        )}
      </section>
    </div>
  );
}

async function MemorialList({ filter, q, showFilters = false }: { filter: A.MemorialFilter; q: string; showFilters?: boolean }) {
  const rows = await A.listMemorials(filter, q);
  return (
    <div>
      {showFilters ? (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {(["published", "drafts", "removed", "demo", "all"] as const).map((f) => (
            <Link key={f} href={`/admin?tab=memorials&f=${f}`} className={`${filter === f ? btnDark : btn} capitalize`}>
              {f}
            </Link>
          ))}
          <form className="ml-auto flex gap-2" action="/admin">
            <input type="hidden" name="tab" value="memorials" />
            <input type="hidden" name="f" value={filter} />
            <label className="sr-only" htmlFor="q">
              Search memorials
            </label>
            <input id="q" name="q" defaultValue={q} placeholder="Pet name, link or owner email" className={`${input} w-64`} />
            <button className={btn}>Search</button>
          </form>
        </div>
      ) : (
        <p className="mb-6 body-6 text-muted">
          Newly published memorials, oldest first. They are already visible; review means someone has looked. Take one down only for abuse, impersonation or
          content that is not a memorial.
        </p>
      )}
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((m) => (
            <li key={m.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="title-3 text-ink">
                    <Link href={`/m/${m.slug}`} target="_blank" className="underline-offset-4 hover:underline">
                      {m.pet_name || "Untitled"}
                    </Link>
                    <span className="ml-2 caption-4 text-muted">/{m.slug}</span>
                  </p>
                  <p className="mt-1 caption-2 text-muted">
                    {m.owner_email ?? "No account yet"} · {m.status} · {m.visibility === "public" ? "public" : "link only"} · {m.photos} photos · {m.gifts} gifts ·{" "}
                    {m.messages} messages
                    {m.ref_code ? ` · via ${m.ref_code}` : ""}
                  </p>
                  <p className="caption-4 text-muted">
                    Created {when(m.created_at)}
                    {m.published_at ? ` · published ${when(m.published_at)}` : ""}
                    {m.reviewed_at ? ` · reviewed ${when(m.reviewed_at)}` : ""}
                  </p>
                  {m.removed_at ? (
                    <p className="mt-2 rounded-xl bg-[#fbe7e5] px-3 py-2 caption-2 text-ink">
                      Taken down {when(m.removed_at)}: {m.removed_reason}
                    </p>
                  ) : null}
                  {m.is_demo ? <p className="mt-2 inline-block rounded-full bg-sage-soft px-2.5 py-0.5 caption-3 text-ink">Example memorial</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {m.status === "published" && !m.removed_at ? (
                    <form action={reviewMemorial}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="on" value={m.reviewed_at ? "0" : "1"} />
                      <button className={m.reviewed_at ? btn : btnDark}>{m.reviewed_at ? "Mark unreviewed" : "Looks fine"}</button>
                    </form>
                  ) : null}
                  <form action={toggleDemo}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="on" value={m.is_demo ? "0" : "1"} />
                    <button className={btn}>{m.is_demo ? "Not an example" : "Use as example"}</button>
                  </form>
                  {m.removed_at ? (
                    <form action={restoreMemorial}>
                      <input type="hidden" name="id" value={m.id} />
                      <button className={btn}>Restore</button>
                    </form>
                  ) : null}
                </div>
              </div>
              {!m.removed_at ? (
                <details className="mt-3">
                  <summary className="cursor-pointer caption-2 text-muted hover:text-ink">Take down…</summary>
                  <form action={removeMemorial} className="mt-3 flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    <label className="sr-only" htmlFor={`r-${m.id}`}>
                      Reason, shown to the owner
                    </label>
                    <input id={`r-${m.id}`} name="reason" required minLength={3} maxLength={300} placeholder="Reason, shown to the owner" className={`${input} min-w-0 flex-1`} />
                    <button className="inline-flex h-10 items-center rounded-full bg-[#a63d3d] px-4 button-sm text-white">Take down</button>
                  </form>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center body-6 text-muted">{filter === "queue" ? "Nothing waiting. Every published memorial has been looked at." : "No memorials here."}</p>
      )}
    </div>
  );
}

async function Messages({ filter }: { filter: "recent" | "hidden" }) {
  const rows = await A.listMessages(filter);
  return (
    <div>
      <div className="mb-6 flex gap-2">
        <Link href="/admin?tab=messages" className={filter === "recent" ? btnDark : btn}>
          Visible
        </Link>
        <Link href="/admin?tab=messages&f=hidden" className={filter === "hidden" ? btnDark : btn}>
          Hidden
        </Link>
      </div>
      {rows.length ? (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {rows.map((r) => (
            <li key={`${r.kind}-${r.id}`} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="caption-2 text-muted">
                  {r.kind === "gift" ? "Gift note" : "Guestbook"} on{" "}
                  <Link href={`/m/${r.slug}`} target="_blank" className="text-ink underline-offset-4 hover:underline">
                    {r.pet_name}
                  </Link>{" "}
                  · {r.name} · {when(r.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-line body-6 text-ink">{r.text || (r.has_audio ? "(voice message)" : "(no text)")}</p>
              </div>
              <div className="flex gap-2">
                <form action={hideMessage}>
                  <input type="hidden" name="kind" value={r.kind} />
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="on" value={r.hidden ? "0" : "1"} />
                  <button className={btn}>{r.hidden ? "Show" : "Hide"}</button>
                </form>
                <form action={deleteMessage}>
                  <input type="hidden" name="kind" value={r.kind} />
                  <input type="hidden" name="id" value={r.id} />
                  <button className={btn}>Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center body-6 text-muted">No messages here.</p>
      )}
    </div>
  );
}

async function Partners() {
  const rows = await A.listPartners();
  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr]">
      <form action={addPartner} className="h-fit space-y-3 rounded-3xl border border-line bg-surface p-6">
        <h2 className="title-2 text-ink">Add a partner</h2>
        <p className="caption-2 text-muted">They get a link like {site.url.replace(/^https?:\/\//, "")}/r/their-code. Memorials started from it are credited to them.</p>
        <label className="block">
          <span className="caption-1 text-ink">Name</span>
          <input name="name" required minLength={2} maxLength={100} className={`${input} mt-1 w-full`} />
        </label>
        <label className="block">
          <span className="caption-1 text-ink">Email (optional)</span>
          <input name="email" type="email" maxLength={200} className={`${input} mt-1 w-full`} />
        </label>
        <label className="block">
          <span className="caption-1 text-ink">Kind</span>
          <select name="kind" className={`${input} mt-1 w-full`} defaultValue="vet">
            <option value="vet">Vet clinic</option>
            <option value="shelter">Shelter or rescue</option>
            <option value="crematorium">Pet crematorium</option>
            <option value="groomer">Groomer or sitter</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="block">
          <span className="caption-1 text-ink">Note (optional)</span>
          <textarea name="note" maxLength={500} rows={2} className={`${input} mt-1 h-auto w-full py-2`} />
        </label>
        <button className={btnDark}>Create link</button>
      </form>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id} className={`rounded-2xl border border-line bg-surface p-5 ${p.active ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="title-3 text-ink">{p.name}</p>
                  <p className="caption-2 text-muted">
                    {p.kind ?? "partner"}
                    {p.email ? ` · ${p.email}` : ""} · added {when(p.created_at)}
                  </p>
                </div>
                <form action={togglePartner}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="on" value={p.active ? "0" : "1"} />
                  <button className={btn}>{p.active ? "Pause link" : "Turn back on"}</button>
                </form>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <CopyLink url={`${site.url}/r/${p.code}`} />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                {(
                  [
                    ["Visits", p.clicks],
                    ["Memorials started", p.memorials],
                    ["Published", p.published],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-paper p-3">
                    <dd className="font-[family-name:var(--font-display)] text-2xl text-ink tabular-nums">{v}</dd>
                    <dt className="caption-4 text-muted">{k}</dt>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center body-6 text-muted">No partners yet. When a clinic or shelter gets in touch, add them here to get their link.</p>
      )}
    </div>
  );
}

async function Log() {
  const rows = await A.recentLog();
  return rows.length ? (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {rows.map((r, i) => (
        <li key={i} className="flex flex-wrap justify-between gap-2 p-4 body-6">
          <span className="text-ink">
            {r.action}
            {r.target ? <span className="text-muted"> · {r.target}</span> : null}
            {r.detail ? <span className="text-muted"> · {r.detail}</span> : null}
          </span>
          <span className="caption-2 text-muted">
            {r.admin_email} · {when(r.created_at)}
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="rounded-2xl border border-dashed border-line p-8 text-center body-6 text-muted">No admin activity yet.</p>
  );
}
