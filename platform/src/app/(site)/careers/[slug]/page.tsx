import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompareButton, SaveButton } from "@/components/client";
import { Guide } from "@/components/guide";
import { Correction } from "@/components/correction";
import { Sources } from "@/components/facts";
import { Ext, Eyebrow } from "@/components/ui";
import { STRENGTHS, TYPES, TYPE_KEYS, type Strength } from "@/lib/assessment";
import { SUBJECTS, type SubjectKey } from "@/lib/constants";
import { fmtYears } from "@/lib/paths";
import { aiState } from "@/lib/server/ai-state";
import { readGuide } from "@/lib/server/guide";
import { getCareer, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await getCareer((await params).slug); return { title: d?.career.title ?? "Career not found", description: d?.career.summary }; }
export default async function Page({ params }: P) {
  const d = await getCareer((await params).slug); if (!d) notFound();
  const { career: c, courses, facts } = d, u = await getUser(), saved = await savedIds(u?.id, "career");
  const [ai, fit] = await Promise.all([aiState(u), u ? readGuide(u.id, { task: "fit", type: "career", slug: c.slug }) : null]);
  const top = [...TYPE_KEYS].sort((a, b) => c.riasec[b] - c.riasec[a]).slice(0, 2);
  return <article><header className="page-head"><Eyebrow>{c.field}</Eyebrow><h1 className="title">{c.title}</h1><p className="lead">{c.summary}</p><div className="row"><SaveButton type="career" id={c.id} saved={saved.has(c.id)} signedIn={!!u} small={false} /><CompareButton type="career" slug={c.slug} /></div></header>
    <div className="split"><div className="stack-lg">{u && <Guide ask={{ task: "fit", type: "career", slug: c.slug }} initial={fit} ai={ai} />}
      <section className="stack"><h2>A working day</h2><p className="lead">{c.dayToDay}</p></section>
      <section className="stack"><h2>How to get in</h2><p className="muted">Common routes in India. Rules change, so check with the official bodies linked here before you decide.</p><ol className="steps">{c.entryRoutes.map((r) => <li key={r}><span>{r}</span></li>)}</ol><p className="row">{c.links.map((l) => <Ext key={l.url} href={l.url} className="btn ghost sm">{l.label}</Ext>)}</p></section>
      <section className="stack"><h2>Courses that lead here</h2>{courses.length ? <div className="grid cols-2">{courses.map((x) => <div className="card" key={x.id}><h3><Link href={`/courses/${x.slug}`}>{x.name}</Link></h3><p className="muted">{x.award}{x.durationYears ? `, ${fmtYears(x.durationYears)}` : ""}</p></div>)}</div> : <p className="notice plain">We have no matching course page yet. Please use the official links above.</p>}</section>
      <section className="stack"><h2>Where it can lead</h2><ol className="steps">{c.progression.map((r) => <li key={r}><span>{r}</span></li>)}</ol></section>
      {c.tasks.length > 0 && <section className="stack"><h2>Typical tasks</h2><p className="muted">From the United States O*NET record for “{c.onetTitle}”. Duties can differ in India.</p><ul className="bullets">{c.tasks.map((x) => <li key={x}>{x}</li>)}</ul></section>}
    </div><aside className="stack-lg sticky"><div className="box"><h2 className="h3">Is it like you?</h2><p>It mostly suits people who enjoy {TYPES[top[0]].plain}, and {TYPES[top[1]].plain}.</p><h4>Subjects it uses</h4><p className="row">{c.subjects.map((s) => <span className="tag" key={s}>{SUBJECTS[s as SubjectKey]}</span>)}</p><h4>Strengths it draws on</h4><ul className="bullets">{c.strengths.map((s) => <li key={s}>{STRENGTHS[s as Strength]}</li>)}</ul>{c.skills.length > 0 && <><h4>Key skills</h4><p className="row">{c.skills.map((s) => <span className="tag" key={s}>{s}</span>)}</p></>}<Link className="btn" href="/assessment">See if it fits you</Link></div><Sources facts={facts} /><Correction entityType="career" entityId={c.id} signedIn={!!u} /></aside></div></article>;
}
