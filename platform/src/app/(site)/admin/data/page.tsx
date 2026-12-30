import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { Empty, Pager } from "@/components/ui";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import * as t from "@/db/schema";
import { pageOf } from "@/lib/server/admin";
import { TABLES, TITLE } from "@/lib/server/records";
import { requireAdmin } from "@/lib/server/session";
const LABEL: Record<t.EntityType, string> = { college: "Colleges", course: "Courses", career: "Careers", scholarship: "Scholarships", exam: "Exams" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const p = await searchParams, type = (p.type in LABEL ? p.type : "college") as t.EntityType, show = ["unverified", "outdated", "hidden"].includes(p.show) ? p.show : "", q = (p.q ?? "").slice(0, 80), page = pageOf(p.page), size = 40;
  const db = await getDb(), T = TABLES[type] as typeof t.colleges, name = sql<string>`${sql.identifier(TITLE[type])}`;
  const where = and(q ? sql`${name} ilike ${"%" + q.replace(/[%_\\]/g, "") + "%"}` : undefined, show === "hidden" ? eq(T.published, false) : show ? sql`exists (select 1 from fact_sources f where f.entity_type = ${type} and f.entity_id = ${ref(T.id)} and f.status = ${show})` : undefined);
  const [[{ n }], rows] = await Promise.all([db.select({ n: sql<number>`count(*)::int` }).from(T).where(where), db.select({ id: T.id, name, published: T.published, checked: sql<number>`(select count(*)::int from fact_sources f where f.entity_type = ${type} and f.entity_id = ${ref(T.id)} and f.status = 'admin_verified')`, facts: sql<number>`(select count(*)::int from fact_sources f where f.entity_type = ${type} and f.entity_id = ${ref(T.id)} and f.status <> 'editorial')` }).from(T).where(where).orderBy(asc(name)).limit(size).offset((page - 1) * size)]);
  const href = (o: Record<string, string | number>) => "/admin/data?" + new URLSearchParams(Object.entries({ type, show, q, ...o }).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
  return <div className="stack"><div className="row between"><h1>Records</h1><Link className="btn" href={`/admin/data/${type}/new`}>Add {type === "exam" ? "an" : "a"} {type}</Link></div><nav className="row" aria-label="Kind of record">{(Object.keys(LABEL) as t.EntityType[]).map((k) => <Link key={k} className={`btn sm ${k === type ? "" : "ghost"}`} aria-current={k === type ? "page" : undefined} href={href({ type: k })}>{LABEL[k]}</Link>)}</nav>
    <form className="row"><input type="hidden" name="type" value={type} /><label className="sr" htmlFor="q">Search by name</label><input id="q" name="q" type="search" className="input" style={{ maxWidth: 340 }} defaultValue={q} placeholder="Search by name" /><label className="sr" htmlFor="show">Show</label><select id="show" name="show" className="select" style={{ maxWidth: 260 }} defaultValue={show}><option value="">Everything</option><option value="unverified">With unconfirmed facts</option><option value="outdated">With facts that may be old</option><option value="hidden">Hidden from students</option></select><button className="btn" style={{ minHeight: 54 }}>Show</button></form>
    {rows.length ? <><p className="muted small">{n} found</p><div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table><thead><tr><th>Name</th><th>Shown</th><th className="num">Facts checked by an admin</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/admin/data/${type}/${r.id}`}>{r.name}</Link></td><td>{r.published ? "Yes" : <span className="tag warn">Hidden</span>}</td><td className="num">{r.checked} of {r.facts}</td></tr>)}</tbody></table></div><Pager page={page} pages={Math.ceil(n / size)} href={(x) => href({ page: x })} /></> : <Empty title="Nothing found" />}</div>;
}
