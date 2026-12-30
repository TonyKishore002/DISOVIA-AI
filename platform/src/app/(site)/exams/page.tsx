import type { Metadata } from "next";
import Link from "next/link";
import { SaveButton } from "@/components/client";
import { Empty, ExamTag, PageHead } from "@/components/ui";
import { fmtDate, todayIST } from "@/lib/constants";
import { examStatus } from "@/lib/dates";
import { listExams, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Entrance exams", description: "Dates, eligibility, pattern and syllabus from official notices." };
const ORDER = { apply: 0, scheduled: 1, unknown: 2, over: 3 };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = "" } = await searchParams, u = await getUser(), today = todayIST();
  const [all, saved] = await Promise.all([listExams(q), savedIds(u?.id, "exam")]);
  const rows = all.map((e) => ({ e, st: examStatus(e.events, today) })).sort((a, b) => ORDER[a.st.status] - ORDER[b.st.status]);
  return <><PageHead eyebrow="Entrance exams" title="Exams and admissions"><p className="lead">Dates come from official notices. Where a body has not announced dates, we say so.</p><p><Link className="link" href="/apply">See how to apply for your course, step by step</Link></p></PageHead>
    <form className="row" role="search" style={{ marginBottom: 32 }}><label className="sr" htmlFor="q">Search exams</label><input id="q" name="q" type="search" className="input" style={{ maxWidth: 420 }} placeholder="Search exams" defaultValue={q} /><button className="btn" style={{ minHeight: 54 }}>Search</button></form>
    {rows.length ? <div className="grid cols-2">{rows.map(({ e, st }) => <article className="card" key={e.id}><p className="row"><ExamTag s={st} />{e.fields.map((f) => <span className="tag" key={f}>{f}</span>)}</p><h3><Link href={`/exams/${e.slug}`}>{e.name} {e.cycle}</Link></h3><p className="muted">{e.purpose ?? e.summary}</p><p className="small">{st.next ? `${st.next.label}: ${fmtDate(st.next.start)}${st.next.end !== st.next.start ? ` to ${fmtDate(st.next.end)}` : ""}.` : st.status === "over" ? "All dates in this cycle have passed." : e.note}</p><div className="foot"><SaveButton key={`${e.id}${saved.has(e.id)}`} type="exam" id={e.id} saved={saved.has(e.id)} signedIn={!!u} /></div></article>)}</div> : <Empty title="No exams match that search" action={<Link className="btn" href="/exams">Show all exams</Link>} />}</>;
}
