import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { ModerateReview } from "@/components/admin";
import { Empty, Pager } from "@/components/ui";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import * as t from "@/db/schema";
import { fmtDate } from "@/lib/constants";
import { pageOf } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const p = await searchParams, show = ["reported", "approved", "rejected"].includes(p.show) ? p.show : "pending", page = pageOf(p.page), db = await getDb();
  const open = sql`exists (select 1 from ${t.reviewReports} r where r.review_id = ${ref(t.reviews.id)} and r.resolved_at is null)`, where = show === "reported" ? open : eq(t.reviews.status, show as "pending");
  const [[{ n }], rows] = await Promise.all([db.select({ n: sql<number>`count(*)::int` }).from(t.reviews).where(where), db.select({ r: t.reviews, college: t.colleges.name, slug: t.colleges.slug, name: t.users.name, email: t.users.email, reasons: sql<string[] | null>`(select array_agg(r.reason) from ${t.reviewReports} r where r.review_id = ${ref(t.reviews.id)} and r.resolved_at is null)` }).from(t.reviews).innerJoin(t.colleges, eq(t.colleges.id, t.reviews.collegeId)).innerJoin(t.users, eq(t.users.id, t.reviews.userId)).where(and(where)).orderBy(desc(t.reviews.createdAt)).limit(20).offset((page - 1) * 20)]);
  return <div className="stack"><h1>Reviews</h1><nav className="row" aria-label="Filter">{[["pending", "Waiting"], ["reported", "Reported"], ["approved", "Published"], ["rejected", "Not published"]].map(([k, l]) => <Link key={k} className={`btn sm ${k === show ? "" : "ghost"}`} aria-current={k === show ? "page" : undefined} href={`/admin/reviews?show=${k}`}>{l}</Link>)}</nav>
    {rows.length ? <ul className="list">{rows.map(({ r, ...x }) => <li key={r.id} className="stack"><div className="stack-sm"><p className="row"><Link className="strong" href={`/colleges/${x.slug}`}>{x.college}</Link><span className="tag yellow">{r.rating} out of 5</span><span className="tag">{r.relation}</span></p><p className="small muted">{x.name} ({x.email}), {fmtDate(r.createdAt)}</p>{x.reasons && <p className="notice bad">Reported: {x.reasons.join("; ")}</p>}<h2 className="h3">{r.title}</h2><p style={{ whiteSpace: "pre-wrap", maxWidth: "75ch" }}>{r.body}</p>{r.moderationNote && <p className="small muted">Reason given: {r.moderationNote}</p>}</div><ModerateReview id={r.id} status={r.status} reported={!!x.reasons} /></li>)}</ul> : <Empty title="Nothing to check here" />}<Pager page={page} pages={Math.ceil(n / 20)} href={(x) => `/admin/reviews?show=${show}&page=${x}`} /></div>;
}
