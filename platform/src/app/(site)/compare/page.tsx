import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { RemoveCompare, type CompareType } from "@/components/client";
import { Guide } from "@/components/guide";
import { Empty, PageHead, Val } from "@/components/ui";
import { STRENGTHS, TYPES, TYPE_KEYS, type Strength } from "@/lib/assessment";
import { SUBJECTS, fmtINR, type SubjectKey } from "@/lib/constants";
import { fmtYears } from "@/lib/paths";
import { aiState } from "@/lib/server/ai-state";
import { readGuide } from "@/lib/server/guide";
import { getCareer, getCollege, getCourse } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Compare" };
const some = <T,>(a: (T | null)[]) => a.filter((x): x is T => x !== null);
const lines = (a: string[]) => a.length ? <ul className="bullets">{a.map((x) => <li key={x}>{x}</li>)}</ul> : null;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const p = await searchParams, type = (["career", "course", "college"].includes(p.type) ? p.type : "college") as CompareType;
  const slugs = [...new Set((p.items ?? "").split(",").filter((s) => /^[a-z0-9-]{1,120}$/.test(s)))].slice(0, 4);
  let head: { slug: string; name: string }[] = [], rows: [string, ReactNode[]][] = [];
  if (type === "career") {
    const d = some(await Promise.all(slugs.map(getCareer))); head = d.map((x) => ({ slug: x.career.slug, name: x.career.title }));
    rows = [["What it is", d.map((x) => x.career.summary)], ["Working day", d.map((x) => x.career.dayToDay)], ["Suits people who enjoy", d.map((x) => TYPES[[...TYPE_KEYS].sort((a, b) => x.career.riasec[b] - x.career.riasec[a])[0]].plain)], ["Subjects", d.map((x) => x.career.subjects.map((s) => SUBJECTS[s as SubjectKey]).join(", "))], ["Strengths", d.map((x) => lines(x.career.strengths.map((s) => STRENGTHS[s as Strength])))], ["How to get in", d.map((x) => lines(x.career.entryRoutes))], ["Where it can lead", d.map((x) => x.career.progression.join(", then "))], ["Courses", d.map((x) => x.courses.length ? <ul className="bullets">{x.courses.map((c) => <li key={c.id}><Link href={`/courses/${c.slug}`}>{c.name}</Link></li>)}</ul> : null)]];
  } else if (type === "course") {
    const d = some(await Promise.all(slugs.map(getCourse))); head = d.map((x) => ({ slug: x.course.slug, name: x.course.name }));
    rows = [["Degree", d.map((x) => x.course.award)], ["What it is", d.map((x) => x.course.description)], ["Length", d.map((x) => fmtYears(x.course.durationYears))], ["Who can apply", d.map((x) => x.course.eligibility && lines(x.course.eligibility))], ["Helpful subjects", d.map((x) => x.course.helpfulSubjects.map((s) => SUBJECTS[s as SubjectKey]).join(", "))],
      ["Main subjects after year one", d.map((x) => lines(x.course.curriculum.filter((s) => s.semester > 2).flatMap((s) => s.subjects.map((y) => y.name)).filter((n) => !/elective|skill|industry|self-learning|project|english|NCC|life skills|physical education/i.test(n)).slice(0, 10)))], ["Careers", d.map((x) => x.careers.map((c) => c.title).join(", "))], ["Colleges in our records", d.map((x) => x.collegeCount ? <Link href={`/colleges?course=${x.course.slug}`}>{x.collegeCount} colleges</Link> : null)]];
  } else {
    const d = some(await Promise.all(slugs.map(getCollege))); head = d.map((x) => ({ slug: x.college.slug, name: x.college.name }));
    const shared = d.length > 1 ? d[0].programmes.filter((q) => q.course && d.every((x) => x.programmes.some((y) => y.course === q.course))).map((q) => q.course) : [];
    rows = [["District", d.map((x) => x.college.district)], ["Type", d.map((x) => x.college.institutionType)], ["TNEA code", d.map((x) => x.college.tneaCode)], ["NIRF rank", d.map((x) => x.college.nirf && `${x.college.nirf.rank} in the ${x.college.nirf.category ?? "Engineering"} list (${x.college.nirf.year}${x.college.nirf.note ? ", whole university" : ""})`)], ["Autonomous", d.map((x) => x.college.autonomous === null ? null : x.college.autonomous ? "Yes" : "No")], ["Affiliation", d.map((x) => x.college.affiliation)], ["Undergraduate places", d.map((x) => x.college.ugIntake)],
      ["Lowest recorded yearly fee", d.map((x) => x.fees.length ? fmtINR(Math.min(...x.fees.map((f) => f.f.perYear))) : null)], ["Accreditation", d.map((x) => x.college.accreditation)], ["Facilities", d.map((x) => x.college.facilities)], ["Student rating", d.map((x) => x.reviews.length ? `${(x.reviews.reduce((s, r) => s + r.rating, 0) / x.reviews.length).toFixed(1)} out of 5 (${x.reviews.length})` : "No reviews yet")],
      ["Programmes", d.map((x) => x.programmes.length ? <><p>{x.programmes.length} listed</p>{lines([...new Set(x.programmes.map((q) => `${q.name}${shared.includes(q.course) ? " (offered by all)" : ""}`))].slice(0, 30))}</> : null)], ["Admission chance", d.map(() => null)]];
  }
  const u = await getUser(), pick = head.map((h) => h.slug), ask = { task: "compare" as const, type, slugs: pick }, [ai, view] = await Promise.all([aiState(u), u && pick.length > 1 ? readGuide(u.id, ask) : null]);
  const tabs: [CompareType, string][] = [["career", "Careers"], ["course", "Courses"], ["college", "Colleges"]];
  return <><PageHead eyebrow="Compare" title="Side by side"><p className="lead">Choose “Compare” on up to four careers, courses or colleges.</p></PageHead><nav className="subnav" aria-label="What to compare">{tabs.map(([t, l]) => <Link key={t} href={`/compare?type=${t}`} aria-current={t === type ? "page" : undefined}>{l}</Link>)}</nav>
    {u && pick.length > 1 && <div style={{ marginBottom: 32 }}><Guide key={pick.join()} ask={ask} initial={view} ai={ai} names={Object.fromEntries(head.map((h) => [h.slug, h.name]))} /></div>}{head.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="compare"><thead><tr><th><span className="sr">Detail</span></th>{head.map((h) => <th key={h.slug} scope="col"><Link href={`/${type}s/${h.slug}`}>{h.name}</Link><br /><RemoveCompare type={type} slug={h.slug} rest={head.map((x) => x.slug).filter((x) => x !== h.slug)} /></th>)}</tr></thead><tbody>{rows.map(([l, v]) => <tr key={l}><th scope="row">{l}</th>{v.map((x, i) => <td key={head[i].slug}><Val>{x}</Val></td>)}</tr>)}</tbody></table></div> : <Empty title="Nothing to compare yet" action={<Link className="btn" href={`/${type}s`}>Browse {type}s</Link>}>Pick two or more, then choose “Compare now”.</Empty>}</>;
}
