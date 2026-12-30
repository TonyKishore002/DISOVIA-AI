import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompareButton, SaveButton } from "@/components/client";
import { Route } from "@/components/apply-guide";
import { AskButton } from "@/components/assistant";
import { routesFor } from "@/lib/apply";
import { todayIST } from "@/lib/constants";
import { getProfile, getSensitive } from "@/lib/server/profile";
import { tneaEligibility } from "@/lib/eligibility";
import { blockedByGroup } from "@/lib/server/recommend";
import { Guide } from "@/components/guide";
import { Correction } from "@/components/correction";
import { Sources } from "@/components/facts";
import { Ext, Eyebrow, Fact, WindowTag } from "@/components/ui";
import { KIND } from "@/lib/live-text";
import { moneyFor } from "@/lib/server/money";
import { SUBJECTS, type SubjectKey } from "@/lib/constants";
import { PATHS, fmtYears } from "@/lib/paths";
import { aiState } from "@/lib/server/ai-state";
import { readGuide } from "@/lib/server/guide";
import { getCourse, listExams, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await getCourse((await params).slug); return { title: d ? `${d.course.award} ${d.course.name}`.replace(/^(\S+) (.*)\(\1\)$/, "$2") : "Course not found", description: d?.course.description }; }
export default async function Page({ params }: P) {
  const d = await getCourse((await params).slug); if (!d) notFound();
  const { course: c, careers, facts, collegeCount } = d, u = await getUser(), saved = await savedIds(u?.id, "course");
  const [ai, fit] = await Promise.all([aiState(u), u ? readGuide(u.id, { task: "fit", type: "course", slug: c.slug }) : null]);
  const [exams, p, sens] = await Promise.all([listExams(), u ? getProfile(u.id) : null, u ? getSensitive(u.id) : null]), way = routesFor(c), today = todayIST(), main = way.main.map((s) => exams.find((e) => e.slug === s)).filter((e) => !!e), also = way.also.map((s) => exams.find((e) => e.slug === s)).filter((e) => !!e);
  const money = await moneyFor(c.stream, sens?.stored ? sens.data : null, today, 6);
  const check = p && way.main[0] === "tnea" ? tneaEligibility(p.marks, sens?.data.community) : null;
  const RULE = { engineering: "These are the minimum rules for TNEA counselling (2026 brochure). Universities with their own admission may ask for something different.", medical: "These are the rules for government-quota admission in Tamil Nadu (2026–27). The full prospectus has more detail.", arts: "These are the 2026–27 rules for government arts and science colleges. Private colleges and universities may ask for something different." }[c.stream];
  const full = c.award === "B.Arch." ? 10 : 8, have = c.curriculum.map((s) => s.semester), missing = Array.from({ length: full }, (_, i) => i + 1).filter((n) => !have.includes(n));
  const electives = c.curriculum.some((s) => s.subjects.some((x) => /elective/i.test(x.name)));
  return <article><header className="page-head"><Eyebrow>{PATHS[c.stream].name}: {c.field}</Eyebrow><h1 className="title">{c.name}</h1><p className="lead">{c.description}</p><div className="row"><SaveButton type="course" id={c.id} saved={saved.has(c.id)} signedIn={!!u} small={false} /><CompareButton type="course" slug={c.slug} /><a className="btn" href="#apply">How to apply</a>{collegeCount > 0 && <Link className="btn yellow sm" href={`/colleges?course=${c.slug}`}>See {collegeCount} colleges</Link>}</div></header>
    <div className="split"><div className="stack-lg">{u && <Guide ask={{ task: "fit", type: "course", slug: c.slug }} initial={fit} ai={ai} />}
      <dl className="facts"><Fact label="Degree">{c.award}</Fact><Fact label="Length">{fmtYears(c.durationYears)}</Fact><Fact label="Official title">{c.officialName}</Fact><Fact label="Helpful subjects">{c.helpfulSubjects.map((s) => SUBJECTS[s as SubjectKey]).join(", ")}</Fact></dl>
      {c.purpose && <section className="stack"><h2>What this course is for</h2><p className="lead">{c.purpose}</p>{(c.workplaces || c.further) && <div className="split-2">{c.workplaces && <div className="stack-sm"><h3 className="h4">Where people work with it</h3><ul className="bullets">{c.workplaces.map((x) => <li key={x}>{x}</li>)}</ul></div>}{c.further && <div className="stack-sm"><h3 className="h4">What you can study next</h3><p>{c.further}</p></div>}</div>}</section>}
      <section className="stack"><h2>Who can apply</h2>{c.eligibility ? <><ul className="bullets">{c.eligibility.map((e) => <li key={e}>{e}</li>)}</ul><p className="muted">{RULE} Meeting them lets you apply. It does not promise a seat. <Link href={`/streams/${c.stream}`}>How admission works</Link></p></> : <p className="na">Information unavailable</p>}{c.note && <p className="notice">{c.note}</p>}{p && blockedByGroup(c, p.stream) && <p className="notice bad">Your Class 12 group in your profile does not meet the usual subject rule for this course. <Link href="/courses">See other courses</Link></p>}{check && check.status !== "unknown" && <p className={`notice ${check.status === "meets" ? "good" : "bad"}`}>{check.status === "meets" ? `Your marks meet the TNEA minimum of ${check.required}%.` : `Your marks are below the TNEA minimum of ${check.required}%. Talk to a teacher about other routes, such as a diploma.`} This checks only whether you can apply.</p>}</section>
      <section className="stack" id="apply"><h2>How to apply</h2>{way.note && <p className="muted">{way.note}</p>}{main.length ? <div>{main.map((e, i) => <Route key={e.slug} e={e} today={today} signedIn={!!u} open={i === 0} n={main.length > 1 ? i + 1 : undefined} />)}</div> : <p className="na">There is no single application for this course.</p>}{also.length > 0 && <p>You can also try {also.map((e, i) => <span key={e.slug}>{i > 0 && (i === also.length - 1 ? " and " : ", ")}<Link href={`/exams/${e.slug}`}>{e.name}</Link></span>)}.</p>}<div className="row"><Link className="btn ghost sm" href={`/apply?course=${c.slug}`}>Open the full plan with dates</Link><AskButton text={`How do I apply for ${c.award} ${c.name}, and what should I do this month?`}>Ask about applying</AskButton></div></section>
      <section className="stack" id="money"><h2>Help with paying for this course</h2>{money.length ? <><ul className="list">{money.map(({ s, w, m }) => <li key={s.id} className="stack-sm"><p className="row"><WindowTag {...w} /><span className="tag">{KIND[s.kind]}</span>{m?.verdict === "likely" && <span className="tag good">Fits what you told us</span>}</p><Link className="strong" href={`/scholarships/${s.slug}`}>{s.name}</Link><p className="muted small">{s.benefit}</p></li>)}</ul><div><Link className="btn ghost sm" href={`/scholarships?stream=${c.stream}`}>See all for {PATHS[c.stream].name.toLowerCase()}</Link></div></> : <p className="muted">Nothing is open right now. <Link href="/scholarships?show=closed">See closed ones</Link> to be ready next year.</p>}</section>
      <section className="stack"><h2>What you will study</h2>{c.curriculum.length ? <><p className="muted">From Anna University’s Regulations 2025 for affiliated colleges. Autonomous colleges and other universities set their own syllabus.</p>
        <div>{c.curriculum.map((s, i) => <details className="acc" key={s.semester} open={i === 0}><summary>Semester {s.semester}</summary><div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table><thead><tr><th>Subject</th><th>Code</th><th className="num">Credits</th></tr></thead><tbody>{s.subjects.map((x, k) => <tr key={k}><td>{x.name}</td><td className="muted">{x.code ?? "–"}</td><td className="num">{x.credits ?? "–"}</td></tr>)}</tbody></table></div></details>)}</div>
        {missing.length > 0 && <p className="notice">{missing.length === 1 ? `Semester ${missing[0]} is` : `Semesters ${missing.join(", ")} are`} not in our record. Open the official syllabus to check.</p>}{c.syllabusUrl && <p><Ext href={c.syllabusUrl} className="btn ghost">Open the official syllabus</Ext></p>}</> : <><p className="na">Information unavailable</p><p className="muted">Each university sets its own syllabus for this degree, and we have not added one yet. Ask the college for its current syllabus.</p></>}</section>
      {c.curriculum.length > 0 && <section className="stack"><h2>Specialising</h2><p>{electives ? "This degree includes programme electives. You choose these in later semesters to go deeper into one area. The official syllabus lists the choices." : <span className="na">Information unavailable</span>}</p></section>}
    </div><aside className="stack-lg sticky"><div className="box"><h2 className="h3">Careers it can lead to</h2>{careers.length ? <ul className="list">{careers.map((x) => <li key={x.id} style={{ padding: "12px 0" }}><Link className="strong" href={`/careers/${x.slug}`}>{x.title}</Link><br /><span className="muted small">{x.summary}</span></li>)}</ul> : <p className="na">No linked careers yet</p>}</div><Sources facts={facts} /><Correction entityType="course" entityId={c.id} signedIn={!!u} /></aside></div></article>;
}
