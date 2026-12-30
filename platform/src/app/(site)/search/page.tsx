import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { listCareers, listColleges, listCourses, listExams, listScholarships } from "@/lib/server/queries";
export const metadata: Metadata = { title: "Search", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const [careers, courses, colleges, sch, exams] = q ? await Promise.all([listCareers({ q }), listCourses({ q }), listColleges({ q, size: 8 }), listScholarships(q), listExams(q)]) : [[], [], { rows: [], total: 0 }, [], []];
  const e = encodeURIComponent(q);
  const groups = [
    { t: "Careers", n: careers.length, all: `/careers?q=${e}`, items: careers.slice(0, 6).map((c) => [`/careers/${c.slug}`, c.title, c.summary]) }, { t: "Courses", n: courses.length, all: `/courses?q=${e}`, items: courses.slice(0, 6).map((c) => [`/courses/${c.slug}`, `${c.award} ${c.name}`, c.description]) },
    { t: "Colleges", n: colleges.total, all: `/colleges?q=${e}`, items: colleges.rows.map((c) => [`/colleges/${c.slug}`, c.name, [c.district, c.institutionType].filter(Boolean).join(", ")]) }, { t: "Scholarships", n: sch.length, all: `/scholarships?q=${e}`, items: sch.slice(0, 6).map((c) => [`/scholarships/${c.slug}`, c.name, c.summary]) }, { t: "Exams", n: exams.length, all: `/exams?q=${e}`, items: exams.slice(0, 6).map((c) => [`/exams/${c.slug}`, c.name, c.summary]) },
  ].filter((g) => g.n);
  return <><PageHead eyebrow="Search" title={q ? `Results for “${q}”` : "Search Disovia"}><form className="search-form" role="search"><label className="sr" htmlFor="q">Search</label><input id="q" className="input" type="search" name="q" defaultValue={q} maxLength={80} /><button className="btn">Search</button></form></PageHead>
    {groups.length ? <div className="stack-lg">{groups.map((g) => <section className="stack" key={g.t}><div className="row between"><h2>{g.t}</h2><Link className="link" href={g.all}>See all {g.n}</Link></div><ul className="list">{g.items.map(([h, t, s]) => <li key={h}><Link className="strong" href={h}>{t}</Link><p className="muted">{s}</p></li>)}</ul></section>)}</div> : q ? <Empty title="Nothing found">Check the spelling or try a broader word. You can also <Link href="/counsellor">ask a question</Link>.</Empty> : null}</>;
}
