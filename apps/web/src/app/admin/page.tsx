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

type Props = { searchParams: Promise<{ tab?: string; f?: string; q?: string; m?: string }> };

const TABS = [
  ["overview", "Overview"],
  ["people", "People"],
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
          {tab === "overview" ? <Overview c={c} metric={(METRICS.some(([m]) => m === sp.m) ? sp.m : "users") as Metric} /> : null}
          {tab === "people" ? <People view={sp.f === "leads" ? "leads" : "users"} q={sp.q ?? ""} /> : null}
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

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const METRICS = [
  ["users", "Sign ups"],
  ["memorials", "Memorials started"],
  ["gifts", "Gifts left"],
  ["cents", "Revenue"],
] as const;
type Metric = (typeof METRICS)[number][0];

function Kpi({ label, value, sub, href }: { label: string; value: string; sub: string; href?: string }) {
  const body = (
    <>
      <p className="caption-2 text-muted">{label}</p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-4xl text-ink tabular-nums">{value}</p>
      <p className="mt-1 caption-5 text-muted">{sub}</p>
    </>
  );
  const cls = "block h-full rounded-3xl border border-line bg-surface p-5";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:bg-white`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Thirty bars, one a day, drawn on the server. Hover a bar for its value. */
function DailyChart({ data, metric }: { data: A.Stats["daily"]; metric: Metric }) {
  const vals = data.map((d) => d[metric]);
  const max = Math.max(1, ...vals);
  const total = vals.reduce((a, b) => a + b, 0);
  const W = 600, H = 160, gap = 4, bw = (W - gap * 29) / 30;
  const fmt = (v: number) => (metric === "cents" ? money(v) : String(v));
  return (
    <figure>
      <figcaption className="mb-3 flex items-baseline justify-between gap-3">
        <span className="caption-2 text-muted">Last 30 days</span>
        <span className="title-3 text-ink tabular-nums">{fmt(total)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="h-auto w-full" role="img" aria-label={`${fmt(total)} in the last 30 days`}>
        <line x1="0" x2={W} y1={H} y2={H} stroke="var(--color-line)" />
        {data.map((d, i) => {
          const v = d[metric];
          const h = v ? Math.max(3, (v / max) * (H - 8)) : 0;
          return (
            <g key={d.day}>
              <rect x={i * (bw + gap)} y={0} width={bw} height={H} fill="transparent">
                <title>{`${shortDay(d.day)}: ${fmt(v)}`}</title>
              </rect>
              {h ? (
                <rect x={i * (bw + gap)} y={H - h} width={bw} height={h} rx={Math.min(3, bw / 2)} fill="var(--color-ink)" opacity={i === 29 ? 1 : 0.78}>
                  <title>{`${shortDay(d.day)}: ${fmt(v)}`}</title>
                </rect>
              ) : null}
            </g>
          );
        })}
        <text x="0" y={H + 14} className="fill-[var(--color-muted)] text-[11px]">
          {shortDay(data[0].day)}
        </text>
        <text x={W} y={H + 14} textAnchor="end" className="fill-[var(--color-muted)] text-[11px]">
          Today
        </text>
      </svg>
    </figure>
  );
}

async function Overview({ c, metric }: { c: Record<string, number>; metric: Metric }) {
  const [s, due] = await Promise.all([A.stats(), A.renewalsDue(45)]);
  const monthChange =
    s.revenuePrevMonth > 0 ? `${s.revenueMonth >= s.revenuePrevMonth ? "+" : ""}${Math.round(((s.revenueMonth - s.revenuePrevMonth) / s.revenuePrevMonth) * 100)}% on last month` : "nothing last month";
  const funnel: [string, number][] = [
    ["Memorials started", s.memorials],
    ["Published", s.published],
    ["Paid", s.paidMemorials],
  ];
  const small: [string, number | string, string][] = [
    ["Waiting for review", c.queue ?? 0, "/admin?tab=queue"],
    ["Gifts this week", s.gifts7, "/admin?tab=messages"],
    ["Gifts in total", s.gifts, "/admin?tab=messages"],
    ["Guestbook entries", s.messages, "/admin?tab=messages"],
    ["Partner link visits", s.partnerClicks, "/admin?tab=partners"],
    ["Memorials from partners", s.partnerMemorials, "/admin?tab=partners"],
    ["In a garden right now", s.hereNow, ""],
    ["Refunds", s.refunds, "/admin/export/orders"],
  ];

  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <li>
          <Kpi label="Users" value={s.users.toLocaleString()} sub={`+${s.users7} this week · +${s.users30} in 30 days`} href="/admin?tab=people" />
        </li>
        <li>
          <Kpi label="Memorials" value={s.memorials.toLocaleString()} sub={`${s.published} published · ${s.drafts} drafts`} href="/admin?tab=memorials&f=all" />
        </li>
        <li>
          <Kpi label="Leads" value={s.leads.toLocaleString()} sub={`${s.leadsFamily} ${s.leadsFamily === 1 ? "family" : "families"} · ${s.leadsPartner} partner${s.leadsPartner === 1 ? "" : "s"} · +${s.leads30} in 30 days`} href="/admin?tab=people&f=leads" />
        </li>
        <li>
          <Kpi label="Revenue, all time" value={money(s.revenue)} sub={`${money(s.revenueMonth)} this month · ${monthChange}`} />
        </li>
      </ul>

      {s.orders === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-3 caption-2 text-muted">
          Revenue reads only from real payments. It will start counting once checkout is switched on; until then it stays at $0.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="rounded-3xl border border-line bg-surface p-6">
          <div className="mb-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Chart">
            {METRICS.map(([m, label]) => (
              <Link
                key={m}
                href={`/admin?tab=overview&m=${m}`}
                role="tab"
                aria-selected={metric === m}
                className={`rounded-full px-3 py-1.5 caption-1 transition-colors ${metric === m ? "bg-ink text-cream" : "bg-paper text-ink hover:bg-sage-soft"}`}
              >
                {label}
              </Link>
            ))}
          </div>
          <DailyChart data={s.daily} metric={metric} />
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="title-3 text-ink">From start to paid</h2>
          <ol className="mt-4 space-y-4">
            {funnel.map(([label, n], i) => (
              <li key={label}>
                <div className="flex items-baseline justify-between caption-1 text-ink">
                  <span>{label}</span>
                  <span className="tabular-nums">
                    {n}
                    {i ? <span className="ml-1.5 caption-5 text-muted">{pct(n, funnel[i - 1][1])}</span> : null}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-paper">
                  <div className="h-2 rounded-full bg-ink" style={{ width: `${funnel[0][1] ? Math.max(n ? 3 : 0, (n / funnel[0][1]) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ol>
          <h3 className="mt-6 caption-1 text-ink">Sales by product</h3>
          {s.byProduct.length ? (
            <ul className="mt-2 space-y-1.5">
              {s.byProduct.map((p) => (
                <li key={p.product} className="flex justify-between caption-2 text-ink">
                  <span className="capitalize">
                    {p.product} <span className="text-muted">× {p.n}</span>
                  </span>
                  <span className="tabular-nums">{money(p.cents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 caption-2 text-muted">No sales yet.</p>
          )}
        </section>
      </div>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {small.map(([label, n, href]) => (
          <li key={label}>
            {href ? (
              <Link href={href} className="block rounded-2xl border border-line bg-surface px-4 py-3 transition-colors hover:bg-white">
                <p className="title-2 text-ink tabular-nums">{n}</p>
                <p className="caption-5 text-muted">{label}</p>
              </Link>
            ) : (
              <div className="rounded-2xl border border-line bg-surface px-4 py-3">
                <p className="title-2 text-ink tabular-nums">{n}</p>
                <p className="caption-5 text-muted">{label}</p>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="title-3 text-ink">Newest users</h2>
            <Link href="/admin?tab=people" className="caption-2 text-muted underline-offset-4 hover:text-ink hover:underline">
              All users
            </Link>
          </div>
          {s.recentUsers.length ? (
            <ul className="mt-3 divide-y divide-line">
              {s.recentUsers.map((u) => (
                <li key={u.email} className="flex justify-between gap-3 py-2.5 caption-2">
                  <span className="truncate text-ink">{u.email}</span>
                  <span className="shrink-0 text-muted">
                    {u.memorials} memorial{u.memorials === 1 ? "" : "s"} · {when(u.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 caption-2 text-muted">No users yet.</p>
          )}
        </section>
        <section className="rounded-3xl border border-line bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="title-3 text-ink">Newest leads</h2>
            <Link href="/admin?tab=people&f=leads" className="caption-2 text-muted underline-offset-4 hover:text-ink hover:underline">
              All leads
            </Link>
          </div>
          {s.recentLeads.length ? (
            <ul className="mt-3 divide-y divide-line">
              {s.recentLeads.map((l) => (
                <li key={`${l.email}-${l.kind}`} className="flex justify-between gap-3 py-2.5 caption-2">
                  <span className="truncate text-ink">
                    {l.email}
                    <span className="text-muted"> · {l.kind === "partner" ? (l.organization ?? "partner") : (l.pet_name ?? "family")}</span>
                  </span>
                  <span className="shrink-0 text-muted">{when(l.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 caption-2 text-muted">No one has joined the waiting list yet.</p>
          )}
        </section>
      </div>

      <section className="rounded-3xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="title-3 text-ink">Renewals in the next 45 days</h2>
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

async function People({ view, q }: { view: "users" | "leads"; q: string }) {
  const [users, leads] = await Promise.all([view === "users" ? A.listUsers(q) : Promise.resolve([]), view === "leads" ? A.listLeads() : Promise.resolve([])]);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Link href="/admin?tab=people" className={view === "users" ? btnDark : btn}>
          Users
        </Link>
        <Link href="/admin?tab=people&f=leads" className={view === "leads" ? btnDark : btn}>
          Leads
        </Link>
        {view === "users" ? (
          <form className="flex gap-2" action="/admin">
            <input type="hidden" name="tab" value="people" />
            <label className="sr-only" htmlFor="uq">
              Search by email
            </label>
            <input id="uq" name="q" defaultValue={q} placeholder="Search by email" className={`${input} w-56`} />
            <button className={btn}>Search</button>
          </form>
        ) : null}
        <div className="ml-auto flex flex-wrap gap-2">
          {(["users", "leads", "memorials", "orders"] as const).map((k) => (
            <a key={k} href={`/admin/export/${k}`} download className={btn}>
              {k[0].toUpperCase() + k.slice(1)} CSV
            </a>
          ))}
        </div>
      </div>
      {view === "users" ? (
        users.length ? (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="border-b border-line caption-3 uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 font-semibold">Last sign in</th>
                  <th className="px-4 py-3 text-right font-semibold">Memorials</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line caption-2 text-ink">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <Link href={`/admin?tab=memorials&f=all&q=${encodeURIComponent(u.email)}`} className="underline-offset-4 hover:underline">
                        {u.email}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted">{when(u.created_at)}</td>
                    <td className="px-4 py-3 text-muted">{when(u.last_seen)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {u.memorials}
                      <span className="text-muted"> ({u.published} live)</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center body-6 text-muted">No users found.</p>
        )
      ) : leads.length ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[40rem] text-left">
            <thead className="border-b border-line caption-3 uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Details</th>
                <th className="px-4 py-3 font-semibold">From</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line caption-2 text-ink">
              {leads.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3">{l.email}</td>
                  <td className="px-4 py-3 capitalize">{l.kind}</td>
                  <td className="px-4 py-3 text-muted">{[l.pet_name, l.organization, l.website, l.country].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="px-4 py-3 text-muted">{l.source ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{when(l.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center body-6 text-muted">No leads yet.</p>
      )}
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
