import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { SaveButton } from "@/components/client";
import { Guide } from "@/components/guide";
import { DeleteButton, TalkButton } from "@/components/result-actions";
import { PageHead } from "@/components/ui";
import { getDb } from "@/db/client";
import { assessments } from "@/db/schema";
import { OLD_WEIGHTS, TYPES, TYPE_KEYS, WEIGHTS, type AssessmentResult, type Part } from "@/lib/assessment";
import { fmtDate } from "@/lib/constants";
import { HELP, inDistress } from "@/lib/server/ai";
import { aiState } from "@/lib/server/ai-state";
import { readGuide } from "@/lib/server/guide";
import { getProfile } from "@/lib/server/profile";
import { savedIds } from "@/lib/server/queries";
import { recommendCourses } from "@/lib/server/recommend";
import { requireUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Your result" };
const PART: Record<Part, string> = { work: "Work you picked", interests: "Interests", subjects: "Subjects", strengths: "Strengths", preferences: "Working style" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id), u = await requireUser(`/assessment/${id || ""}`);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const [row] = await (await getDb()).select().from(assessments).where(and(eq(assessments.id, id), eq(assessments.userId, u.id))); if (!row) notFound();
  const r = row.result as unknown as AssessmentResult, [saved, p] = await Promise.all([savedIds(u.id, "career"), getProfile(u.id)]), [courses, ai, report] = await Promise.all([recommendCourses(p, r, 6), aiState(u), readGuide(u.id, { task: "report", assessmentId: id, language: "en" })]), w = row.answers as { proudOf?: string; avoid?: string; ambition?: string; reflections?: { a: string }[] };
  return <><PageHead eyebrow={`Your result, ${fmtDate(row.createdAt)}`} title={r.flat ? "You have wide interests" : `You lean ${TYPES[r.top[0]].name.toLowerCase()} and ${TYPES[r.top[1]].name.toLowerCase()}`}><p className="lead">{r.flat ? "Your answers point in several directions, so treat this list as a wide starting point. Trying a few of them will tell you more than any test." : `You seem to enjoy ${TYPES[r.top[0]].plain}, and ${TYPES[r.top[1]].plain}.`}</p><div className="row"><TalkButton assessmentId={id} /><Link className="btn ghost" href="/assessment">Do it again</Link><DeleteButton url={`/api/assessment/${id}`} to="/dashboard" label="Delete this result" ask="Delete this result for good?" /></div></PageHead>
    <div className="stack-lg">{inDistress([w.proudOf, w.avoid, w.ambition, ...(w.reflections ?? []).map((x) => x.a)].join(" ")) && <p className="notice">{HELP}</p>}<Guide ask={{ task: "report", assessmentId: id }} initial={report} ai={ai} auto saved={[...saved]} /><section className="split"><div className="stack"><h2>How every career compared</h2><p className="muted">This list comes from a fixed method, not AI. It is ordered by how closely each career fits your answers. A match is not a promise that you will like it or get in.</p>
      <div className="stack">{r.matches.map((m) => <article className="card" key={m.slug}><p className="row"><span className={`tag ${m.label === "Strong match" ? "good" : m.label === "Good match" ? "blue" : ""}`}>{m.label}</span><span className="tag">{m.field}</span></p><h3><Link href={`/careers/${m.slug}`}>{m.title}</Link></h3><ul className="bullets">{m.reasons.map((x) => <li key={x}>{x}</li>)}</ul>{m.cautions.map((x) => <p className="notice" key={x}>{x}</p>)}<details><summary className="small link" style={{ cursor: "pointer" }}>How this match was worked out</summary><div className="stack-sm" style={{ marginTop: 12 }}>{(Object.keys(m.parts) as Part[]).map((k) => <div className="part" key={k}><span>{PART[k]}</span><div className="meter" role="img" aria-label={`${Math.round(m.parts[k]! * 100)} out of 100`}><i style={{ width: `${m.parts[k]! * 100}%` }} /></div></div>)}<p className="small muted">{Object.entries(r.version === 2 ? WEIGHTS : OLD_WEIGHTS).filter(([, n]) => n).map(([k, n]) => `${PART[k as Part]} ${n}%`).join(", ")}. Marks are not part of the score.</p></div></details><div className="foot"><SaveButton key={`${m.careerId}${saved.has(m.careerId)}`} type="career" id={m.careerId} saved={saved.has(m.careerId)} signedIn /></div></article>)}</div></div>
      <aside className="stack-lg sticky"><div className="box"><h2 className="h3">Your interests</h2>{[...TYPE_KEYS].sort((a, b) => r.vector[b] - r.vector[a]).map((t) => <div className="part" key={t}><span title={TYPES[t].plain}>{TYPES[t].name}</span><div className="meter" role="img" aria-label={`${r.vector[t].toFixed(1)} out of 5`}><i style={{ width: `${(r.vector[t] / 5) * 100}%` }} /></div></div>)}</div>
        <div className="box tint"><h2 className="h3">Before you decide</h2><ul className="bullets small"><li>Talk to someone who does the job.</li><li>Try a small project or a short course.</li><li>Share this page with a parent or teacher.</li></ul></div>{!r.usedProfile.subjects && <p className="notice">You had no favourite subjects in your profile, so they were not counted. <Link href="/profile">Add them</Link> and try again.</p>}</aside></section>
      {courses.length > 0 && <section className="stack"><h2>Courses that lead there</h2><p className="muted">Chosen from the careers above and the subjects you enjoy.</p><div className="grid cols-3">{courses.map((c) => <article className="card" key={c.id}><p><span className="tag">{c.award}</span></p><h3><Link href={`/courses/${c.slug}`}>{c.name}</Link></h3>{c.reasons.map((x) => <p className="small muted" key={x}>{x}</p>)}<div className="foot"><Link className="btn ghost sm" href={`/apply?course=${c.slug}`}>How to apply</Link></div></article>)}</div></section>}</div></>;
}
