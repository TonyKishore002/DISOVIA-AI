import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KeyDates, Steps } from "@/components/apply-guide";
import { AskButton } from "@/components/assistant";
import { SaveButton } from "@/components/client";
import { Correction } from "@/components/correction";
import { Sources } from "@/components/facts";
import { JustSeen } from "@/components/live";
import { AddTask } from "@/components/tasks";
import { ExamTag, Ext, Eyebrow, Fact } from "@/components/ui";
import { fmtDate, todayIST } from "@/lib/constants";
import { eventStatus, examStatus } from "@/lib/dates";
import { recentUpdates } from "@/lib/server/live";
import { getExam, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await getExam((await params).slug); return { title: d ? `${d.e.name} ${d.e.cycle}` : "Exam not found", description: d?.e.summary }; }
const T = { past: ["bad", "Over"], now: ["good", "Now"], next: ["blue", "Coming up"] } as const;
export default async function Page({ params }: P) {
  const d = await getExam((await params).slug); if (!d) notFound();
  const { e, facts } = d, today = todayIST(), u = await getUser(), saved = await savedIds(u?.id, "exam"), seen = await recentUpdates({ type: "exam", id: e.id, days: 30, limit: 6 });
  const list = (x: string[] | null) => x ? <ul className="bullets">{x.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="na">Information unavailable</p>;
  return <article><header className="page-head"><Eyebrow>{e.kind}</Eyebrow><h1 className="title">{e.name} {e.cycle}</h1><p className="lead">{e.summary}</p><div className="row"><ExamTag s={examStatus(e.events, today)} /></div><div className="row"><SaveButton type="exam" id={e.id} saved={saved.has(e.id)} signedIn={!!u} small={false} /><Ext className="btn yellow" href={e.officialUrl}>Official website</Ext>{u && <AddTask title={`Prepare for ${e.name} ${e.cycle}`} href={`/exams/${e.slug}`} dueOn={examStatus(e.events, today).next?.end} />}</div></header>
    <div className="split"><div className="stack-lg">{e.purpose && <section className="stack"><h2>What it is for</h2><p className="lead">{e.purpose}</p></section>}{e.note && <p className="notice">{e.note}</p>}<JustSeen rows={seen} />
      <section className="stack"><h2>Dates</h2>{e.events.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table><thead><tr><th>What</th><th>When</th><th>Status</th></tr></thead><tbody>{e.events.map((v) => { const s = eventStatus(v, today); return <tr key={v.label}><td>{v.label}</td><td>{fmtDate(v.start)}{v.end !== v.start && ` to ${fmtDate(v.end)}`}</td><td><span className={`tag ${T[s][0]}`}>{T[s][1]}</span></td></tr>; })}</tbody></table></div> : <KeyDates e={e} today={today} />}<div><AskButton text={`What is the latest official news on ${e.name} ${e.cycle}? Are any dates announced?`}>Check for new dates</AskButton></div></section>
      {e.steps && <section className="stack"><h2>How to apply</h2><Steps steps={e.steps} /></section>}{e.documents && <section className="stack"><h2>Keep these ready</h2><ul className="bullets">{e.documents.map((x) => <li key={x}>{x}</li>)}</ul></section>}{e.lastCycle.length > 0 && e.events.length > 0 && <section className="stack"><h2>Last year’s dates</h2><KeyDates e={{ ...e, events: [] }} today={today} /></section>}
      <section className="stack"><h2>Who can take it</h2>{list(e.eligibility)}</section><section className="stack"><h2>Pattern</h2>{list(e.pattern)}</section><section className="stack"><h2>Syllabus</h2>{list(e.syllabus)}{e.syllabusUrl && <p><Ext className="btn ghost sm" href={e.syllabusUrl}>Look for the full syllabus on the official site</Ext></p>}</section>
      <dl className="facts"><Fact label="Run by">{e.body}</Fact><Fact label="Fee">{e.fee}</Fact></dl></div><aside className="stack-lg sticky"><Sources facts={facts} /><Correction entityType="exam" entityId={e.id} signedIn={!!u} /></aside></div></article>;
}
