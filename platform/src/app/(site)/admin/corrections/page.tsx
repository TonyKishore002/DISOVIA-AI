import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Act } from "@/components/admin";
import { Empty, Ext } from "@/components/ui";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import { corrections } from "@/db/schema";
import { fmtDate } from "@/lib/constants";
import { requireAdmin } from "@/lib/server/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const p = await searchParams, show = p.show === "done" ? "done" : "open", c = corrections;
  const rows = await (await getDb()).select({ c, name: sql<string | null>`case ${ref(c.entityType)} when 'college' then (select name from colleges where id = ${ref(c.entityId)}) when 'course' then (select name from courses where id = ${ref(c.entityId)}) when 'career' then (select title from careers where id = ${ref(c.entityId)}) when 'scholarship' then (select name from scholarships where id = ${ref(c.entityId)}) else (select name from exams where id = ${ref(c.entityId)}) end` }).from(c).where(show === "open" ? eq(c.status, "open") : sql`${c.status} <> 'open'`).orderBy(desc(c.createdAt)).limit(200);
  return <div className="stack"><h1>Corrections from students</h1><nav className="row" aria-label="Filter">{[["open", "Open"], ["done", "Closed"]].map(([k, l]) => <Link key={k} className={`btn sm ${k === show ? "" : "ghost"}`} href={`/admin/corrections?show=${k}`} aria-current={k === show ? "page" : undefined}>{l}</Link>)}</nav><p className="muted">Check each one against an official page, then edit the record. Closing it here does not change any data.</p>
    {rows.length ? <ul className="list">{rows.map(({ c, name }) => <li key={c.id} className="stack-sm"><p><Link className="strong" href={`/admin/data/${c.entityType}/${c.entityId}`}>{name ?? "Deleted record"}</Link> <span className="muted small">{c.entityType}, {fmtDate(c.createdAt)}</span></p><p style={{ whiteSpace: "pre-wrap" }}>{c.message}</p>{c.evidenceUrl && <p className="small">Evidence: <Ext href={c.evidenceUrl}>{c.evidenceUrl}</Ext></p>}<div className="row">{c.status === "open" ? <><Act method="PATCH" url={`/api/admin/corrections/${c.id}`} body={{ status: "accepted" }}>I fixed it</Act><Act method="PATCH" url={`/api/admin/corrections/${c.id}`} body={{ status: "rejected" }}>Not needed</Act></> : <><span className="tag">{c.status === "accepted" ? "Fixed" : "Not needed"}</span><Act method="PATCH" url={`/api/admin/corrections/${c.id}`} body={{ status: "open" }}>Open again</Act></>}</div></li>)}</ul> : <Empty title="No corrections here" />}</div>;
}
