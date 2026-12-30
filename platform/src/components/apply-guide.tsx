import Link from "next/link";
import type { Exam } from "@/lib/server/queries";
import { fmtDate } from "@/lib/constants";
import { eventStatus, examStatus } from "@/lib/dates";
import { AskButton } from "./assistant";
import { AddTask } from "./tasks";
import { ExamTag, Ext } from "./ui";

const span = (e: { start: string; end: string }) => `${fmtDate(e.start)}${e.end !== e.start ? ` to ${fmtDate(e.end)}` : ""}`;
/** Dates still to come. When none are announced, last year's are shown and labelled as last year's. */
export function KeyDates({ e, today }: { e: Exam; today: string }) {
  const next = e.events.filter((v) => eventStatus(v, today) !== "past");
  if (next.length) return <ul className="when">{next.map((v) => <li key={v.label}><b>{span(v)}</b><span>{v.label}{eventStatus(v, today) === "now" && <> <span className="tag good">Open now</span></>}</span></li>)}</ul>;
  return <div className="stack-sm"><p>{e.events.length ? "All dates in this cycle have passed." : `The ${e.cycle} dates are not announced yet.`}{e.lastCycle.length > 0 && " Last year’s dates show you when to be ready:"}</p>{e.lastCycle.length > 0 && <ul className="when old">{e.lastCycle.map((v) => <li key={v.label}><b>{span(v)}</b><span>{v.label}</span></li>)}</ul>}</div>;
}
export const Steps = ({ steps }: { steps: string[] }) => <ol className="how">{steps.map((s) => <li key={s}><span>{s}</span></li>)}</ol>;
/** One admission route, from first form to joining. */
export function Route({ e, today, signedIn, open, n }: { e: Exam; today: string; signedIn: boolean; open: boolean; n?: number }) {
  const st = examStatus(e.events, today), name = `${e.name} ${e.cycle}`;
  return <details className="acc route" open={open}><summary><span>{n ? `${n}. ` : ""}{name}</span></summary><div className="stack">
    <p className="row"><ExamTag s={st} /><Link className="small" href={`/exams/${e.slug}`}>Eligibility and pattern</Link></p>
    <div className="split-2"><div className="stack-sm"><h4>When</h4><KeyDates e={e} today={today} /></div><div className="stack-sm"><h4>Fee</h4><p>{e.fee ?? <span className="na">Information unavailable</span>}</p></div></div>
    {e.steps ? <div className="stack-sm"><h4>What to do</h4><Steps steps={e.steps} /></div> : <p className="na">Steps are not in our records. Follow the official website.</p>}
    {e.documents && <div className="stack-sm"><h4>Keep these ready</h4><ul className="bullets cols">{e.documents.map((d) => <li key={d}>{d}</li>)}</ul></div>}
    <div className="row"><Ext className="btn yellow" href={e.officialUrl}>Official website</Ext>{signedIn && <AddTask title={`Apply through ${name}`} href={`/exams/${e.slug}`} dueOn={st.next && st.next.type !== "exam" ? st.next.end : undefined} />}<AskButton text={`What is the latest official news on ${name}? Are any dates announced?`}>Check for new dates</AskButton></div></div></details>;
}
