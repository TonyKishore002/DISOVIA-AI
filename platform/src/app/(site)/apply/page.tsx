import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { KeyDates, Route } from "@/components/apply-guide";
import { AskButton } from "@/components/assistant";
import { FilterForm } from "@/components/client";
import { AddTask } from "@/components/tasks";
import { PageHead } from "@/components/ui";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
import { BOARD_EXAM, routesFor } from "@/lib/apply";
import { fmtDate, todayIST } from "@/lib/constants";
import { eventStatus } from "@/lib/dates";
import { PATHS, STREAM_KEYS } from "@/lib/paths";
import { getProfile } from "@/lib/server/profile";
import { listCourses, listExams, savedIds } from "@/lib/server/queries";
import { blockedByGroup, latestAssessment, recommendCourses } from "@/lib/server/recommend";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "How to apply", description: "Step-by-step applications for engineering, medical, and arts and science courses in Tamil Nadu, with official dates, fees and papers." };
const NOW = [["Check your name, date of birth and photo on your Aadhaar card, and correct any mistake", "Application forms are matched with it."], ["Get your community, nativity and income certificates, if you will claim them", "They are issued by the revenue office and can take time in the admission season."], ["Choose one mobile number and one email address, and keep them all year", "Every form, OTP and result goes there."], ["Scan your Class 10 and Class 11 mark sheets, photo and signature", "Almost every form asks for them."]];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { course = "" } = await searchParams, u = await getUser(), today = todayIST(), [all, exams] = await Promise.all([listCourses({}), listExams()]), one = all.find((c) => c.slug === course);
  const p = u ? await getProfile(u.id) : null;
  let list = one ? [one] : [], from: "one" | "saved" | "assessment" | null = one ? "one" : null;
  if (!one && u) {
    const ids = await savedIds(u.id, "course"); list = all.filter((c) => ids.has(c.id)).slice(0, 6); if (list.length) from = "saved";
    if (!list.length) { const last = await latestAssessment(u.id), rec = await recommendCourses(p!, last?.result ?? null, 4); list = rec.map((r) => all.find((c) => c.slug === r.slug)!).filter(Boolean); if (list.length) from = "assessment"; }
  }
  const pick = (get: (r: ReturnType<typeof routesFor>) => string[]) => [...new Set(list.flatMap((c) => get(routesFor(c))))].map((s) => exams.find((e) => e.slug === s)).filter((e) => !!e);
  const main = pick((r) => r.main), also = pick((r) => r.also).filter((e) => !main.includes(e)), board = exams.find((e) => e.slug === BOARD_EXAM), notes = [...new Set(list.map((c) => routesFor(c).note).filter(Boolean))];
  const school = !p || !["completed12", "degree", "diploma"].includes(p.educationLevel ?? ""), dated = [...(school && board ? [board] : []), ...main, ...also];
  const coming = dated.flatMap((e) => e.events.filter((v) => eventStatus(v, today) !== "past").map((v) => ({ ...v, e }))).sort((a, b) => a.start.localeCompare(b.start)), waiting = dated.filter((e) => !e.events.some((v) => eventStatus(v, today) !== "past"));
  const ids = u ? [...await savedIds(u.id, "college")] : [], colleges = ids.length ? await (await getDb()).select({ slug: t.colleges.slug, name: t.colleges.name, website: t.colleges.website }).from(t.colleges).where(and(inArray(t.colleges.id, ids), eq(t.colleges.published, true))).limit(12) : [];
  const blocked = list.filter((c) => p && blockedByGroup(c, p.stream));
  return <><PageHead eyebrow="How to apply" title={from === "one" ? `Apply for ${one!.award} ${one!.name}`.replace(/^(Apply for) (\S+) (.*)\(\2\)$/, "$1 $3") : list.length ? "My application plan" : "Apply with confidence"}><p className="lead">{list.length ? "Every form, exam, paper and date for your courses, in order. Steps and fees come from the latest official prospectus." : "Choose a course and see every step from the first form to joining college."}</p></PageHead>
    <div className="stack-lg">
      <FilterForm action="/apply"><div className="row" style={{ alignItems: "end" }}><div className="field" style={{ flex: "1 1 280px", maxWidth: 520 }}><label htmlFor="ap-c">Show the steps for</label><select id="ap-c" name="course" className="select" defaultValue={one?.slug ?? ""}><option value="">{u ? "My saved or suggested courses" : "Choose a course"}</option>{STREAM_KEYS.map((k) => <optgroup key={k} label={PATHS[k].name}>{all.filter((c) => c.stream === k).map((c) => <option key={c.slug} value={c.slug}>{c.award === c.name ? c.name : `${c.award} ${c.name}`}</option>)}</optgroup>)}</select></div><button className="btn" style={{ minHeight: 54 }}>Show steps</button></div></FilterForm>
      {!list.length ? <div className="grid cols-3">{STREAM_KEYS.map((k) => <article className="card" key={k}><h2 className="h3">{PATHS[k].name}</h2><p className="muted small">{PATHS[k].groups}.</p><ul className="stack-sm" style={{ listStyle: "none" }}>{PATHS[k].routes.map((r) => <li key={r.name}><Link className="strong" href={r.href}>{r.name}</Link><p className="small muted">{r.text}</p></li>)}</ul></article>)}{!u && <p className="notice" style={{ gridColumn: "1/-1" }}><Link href="/register?next=/apply">Create a free account</Link> to keep one plan for all the courses you save.</p>}</div> : <>
        {from !== "one" && <p>{from === "saved" ? "Built from the courses you saved: " : "You have not saved a course yet, so this uses the courses suggested by your assessment: "}{list.map((c, i) => <span key={c.slug}>{i > 0 && ", "}<Link href={`/courses/${c.slug}`}>{c.name}</Link></span>)}.</p>}
        {blocked.map((c) => <p className="notice bad" key={c.slug}>Your Class 12 group does not meet the usual subject rule for {c.name}. <Link href={`/courses/${c.slug}`}>Read who can apply</Link></p>)}
        <section className="split"><div className="stack"><h2>What is coming up</h2>{coming.length ? <ul className="when">{coming.map((v) => <li key={v.e.slug + v.label}><b>{fmtDate(v.start)}{v.end !== v.start && ` to ${fmtDate(v.end)}`}</b><span><Link href={`/exams/${v.e.slug}`}>{v.e.name}</Link>: {v.label.charAt(0).toLowerCase() + v.label.slice(1)} {eventStatus(v, today) === "now" && <span className="tag good">Open now</span>}</span></li>)}</ul> : <p className="muted">No dates are announced yet for these routes.</p>}
          {waiting.length > 0 && <details className="acc"><summary>Not announced yet: {waiting.map((e) => e.name.match(/\(([A-Z]{4,})\)/)?.[1] ?? e.name).join(", ")}</summary><div className="stack">{waiting.map((e) => <div className="stack-sm" key={e.slug}><h3 className="h4"><Link href={`/exams/${e.slug}`}>{e.name}</Link></h3><KeyDates e={e} today={today} /></div>)}</div></details>}</div>
          <aside className="box tint stack"><h2 className="h3">Do these now</h2><ul className="stack" style={{ listStyle: "none" }}>{NOW.map(([a, b]) => <li key={a} className="stack-sm"><span className="strong">{a}</span><span className="small">{b}</span>{u && <span><AddTask title={a.slice(0, 155)} href="/apply" /></span>}</li>)}</ul></aside></section>
        <section className="stack"><h2>{main.length > 1 ? "Your steps, in order" : "Your steps"}</h2>{notes.map((n) => <p className="muted" key={n} style={{ maxWidth: "74ch" }}>{n}</p>)}{main.length ? <div>{main.map((e, i) => <Route key={e.slug} e={e} today={today} signedIn={!!u} open={i === 0} n={main.length > 1 ? i + 1 : undefined} />)}</div> : <p className="na">There is no single application for this course.</p>}</section>
        {also.length > 0 && <section className="stack"><h2>Exams that open more colleges</h2><p className="muted">You do not have to take these. Each one gives you more places to choose from.</p><div>{also.map((e) => <Route key={e.slug} e={e} today={today} signedIn={!!u} open={false} />)}</div></section>}
        <section className="grid cols-2"><div className="box"><h2 className="h3">Your colleges</h2>{colleges.length ? <><p className="small muted">Put these in order before counselling starts.</p><ol className="bullets" style={{ listStyle: "decimal" }}>{colleges.map((c) => <li key={c.slug}><Link href={`/colleges/${c.slug}`}>{c.name}</Link></li>)}</ol></> : <><p>You need a list of colleges in order of choice before counselling.</p><Link className="btn" href={`/colleges?course=${list[0].slug}`}>Find colleges</Link></>}</div>
          <div className="box"><h2 className="h3">Money</h2><p>Look for scholarships before you pay the first fee. Some are applied for only during admission.</p><div className="row"><Link className="btn" href="/scholarships">See scholarships</Link><AskButton text="Which papers and dates should I prepare first for my courses, and why?">Ask what to do first</AskButton></div></div></section></>}
    </div></>;
}
