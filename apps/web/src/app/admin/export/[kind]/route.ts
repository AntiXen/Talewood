import { requireAdmin } from "@/lib/server/auth";
import { exportRows, logAction, type ExportKind } from "@/lib/server/admin";

const KINDS: ExportKind[] = ["users", "leads", "memorials", "orders"];

/** One cell: quoted, and a leading = + - @ is defused so spreadsheets never run it as a formula. */
function cell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) || s.startsWith("'") ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return new Response("Not found", { status: 404 });
  const { kind } = await params;
  if (!KINDS.includes(kind as ExportKind)) return new Response("Not found", { status: 404 });
  const rows = await exportRows(kind as ExportKind);
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const csv = "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
  await logAction(admin.email, "export", kind, `${rows.length} rows`);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="talewood-${kind}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
