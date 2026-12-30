import type { Metadata } from "next";
import Link from "next/link";
import { CompareButton, FilterForm, SaveButton } from "@/components/client";
import { Empty, PageHead } from "@/components/ui";
import { StreamTabs } from "@/components/stream-tabs";
import { isStream } from "@/lib/paths";
import { awards, listCourses, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Courses", description: "Engineering, medical, and arts and science degrees explained: what you learn, who can apply and where they lead." };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = "", field = "", award = "", stream = "" } = await searchParams, u = await getUser();
  const [rows, all, saved, degrees] = await Promise.all([listCourses({ q, field, award, stream }), listCourses({ stream }), savedIds(u?.id, "course"), awards()]);
  const fields = [...new Set(all.map((c) => c.field))], mine = degrees.filter((d) => all.some((c) => c.award === d));
  return <><PageHead eyebrow="Courses" title="Look inside each degree"><p className="lead">Engineering, medical, and arts and science degrees in plain words: what you learn, who can apply and where it can lead.</p></PageHead>
    <StreamTabs base="/courses" now={stream} />
    <FilterForm action="/courses">{isStream(stream) && <input type="hidden" name="stream" value={stream} />}<div className="field"><label htmlFor="q">Search courses and subjects</label><input id="q" name="q" type="search" defaultValue={q} className="input" /></div><div className="field"><label htmlFor="f">Field</label><select id="f" name="field" className="select" defaultValue={field}><option value="">All fields</option>{fields.map((f) => <option key={f}>{f}</option>)}</select></div><div className="field"><label htmlFor="a">Degree</label><select id="a" name="award" className="select" defaultValue={award}><option value="">All degrees</option>{mine.map((f) => <option key={f}>{f}</option>)}</select></div><button className="btn" style={{ minHeight: 54 }}>Search</button></FilterForm>
    <p className="muted" style={{ marginBottom: 20 }} role="status">{rows.length} {rows.length === 1 ? "course" : "courses"}</p>
    {rows.length ? <div className="grid cols-3">{rows.map((c) => <article className="card" key={c.id}><p className="row"><span className="tag yellow">{c.award}</span><span className="tag">{c.field}</span></p><h3><Link href={`/courses/${c.slug}`}>{c.name}</Link></h3><p className="muted">{c.description}</p><p className="small">{c.colleges ? `${c.colleges} colleges list it` : "No college records yet"}{c.semesters ? `. Subjects shown for ${c.semesters} semesters` : ""}.</p><div className="foot"><SaveButton key={`${c.id}${saved.has(c.id)}`} type="course" id={c.id} saved={saved.has(c.id)} signedIn={!!u} /><CompareButton type="course" slug={c.slug} /></div></article>)}</div> : <Empty title="No courses match that search" action={<Link className="btn" href="/courses">Show all courses</Link>}>Try a shorter word or remove a filter.</Empty>}</>;
}
