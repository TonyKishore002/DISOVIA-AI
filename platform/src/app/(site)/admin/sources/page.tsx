import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { Act, SourceForm } from "@/components/admin";
import { Empty, Ext } from "@/components/ui";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import { factSources, sources, users } from "@/db/schema";
import { fmtDate } from "@/lib/constants";
import { requireAdmin } from "@/lib/server/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const { show = "all" } = await searchParams;
  const all = await (await getDb()).select({ s: sources, n: sql<number>`(select count(*)::int from ${factSources} f where f.source_id = ${ref(sources.id)})`, by: sql<string | null>`(select u.name from ${users} u where u.id = ${ref(sources.verifiedBy)})` }).from(sources).orderBy(sql`${sources.slug} like 'au-syl%'`, asc(sources.publisher), asc(sources.title));
  const F: Record<string, [string, (s: typeof all[0]["s"]) => boolean]> = { all: ["All", () => true], changed: ["Changed", (s) => s.changed], failed: ["Could not reach", (s) => !!s.lastError], never: ["Never checked", (s) => !s.lastCheckedAt], unverified: ["Not reviewed by an admin", (s) => !s.verifiedAt] };
  const rows = all.filter((r) => (F[show] ?? F.all)[1](r.s));
  return <div className="stack-lg"><section className="stack"><div className="row between"><h1>Sources</h1><Act url="/api/admin/sources/check" className="btn" show="checkMany">Check the 8 oldest</Act></div><p className="prose">A check opens the official page and compares it with the last copy. It tells you that something changed. It does not change any facts, so please read the page and update the records yourself.</p>
    <nav className="row" aria-label="Filter">{Object.entries(F).map(([k, [l, f]]) => <Link key={k} className={`btn sm ${k === show ? "" : "ghost"}`} href={`/admin/sources?show=${k}`} aria-current={k === show ? "page" : undefined}>{l} ({all.filter((r) => f(r.s)).length})</Link>)}</nav>
    {rows.length ? <ul className="list">{rows.map(({ s, n, by }) => <li key={s.id} className="stack-sm" id={`s${s.id}`}><p><Ext href={s.url} className="strong">{s.title}</Ext> <span className="muted">{s.publisher}, {s.kind}. Supports {n} {n === 1 ? "fact" : "facts"}.</span></p>
      <p className="row small">{s.changed && <span className="tag bad">Changed since last read</span>}{s.lastError && <span className="tag warn">{s.lastError}</span>}<span>Read {fmtDate(s.retrievedAt)}</span><span>{s.lastCheckedAt ? `Last check ${fmtDate(s.lastCheckedAt)}` : "Never checked by the website"}</span><span>{s.verifiedAt ? `Reviewed ${fmtDate(s.verifiedAt)}${by ? ` by ${by}` : ""}` : "Not reviewed by an admin"}</span></p>
      <div className="row"><Act url="/api/admin/sources/check" body={{ id: s.id }} show="check">Check now</Act><Act url={`/api/admin/sources/${s.id}`} body={{ action: "verify" }}>I reviewed this source</Act>{n > 0 && <Act url={`/api/admin/sources/${s.id}`} body={{ action: "outdate" }} ask={`Mark its ${n} facts as possibly old?`} show="outdate">Mark its facts as old</Act>}</div><details><summary className="small link" style={{ cursor: "pointer" }}>Edit</summary><div style={{ paddingTop: 16, maxWidth: 640 }}><SourceForm id={s.id} title={s.title} publisher={s.publisher} address={s.url} kind={s.kind} /></div></details></li>)}</ul> : <Empty title="Nothing here" />}</section>
    <section className="box" id="add" style={{ maxWidth: 720, scrollMarginTop: 120 }}><h2 className="h3">Add a source</h2><SourceForm /></section></div>;
}
