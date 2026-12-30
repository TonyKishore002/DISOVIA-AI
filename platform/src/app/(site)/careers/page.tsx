import type { Metadata } from "next";
import Link from "next/link";
import { CompareButton, FilterForm, SaveButton } from "@/components/client";
import { Empty, PageHead } from "@/components/ui";
import { fieldsOf, listCareers, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Careers", description: "What the work is like, how to get in and where it can lead." };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = "", field = "" } = await searchParams, u = await getUser();
  const [rows, fields, saved] = await Promise.all([listCareers({ q, field }), fieldsOf("careers"), savedIds(u?.id, "career")]);
  return <><PageHead eyebrow="Careers" title="What could you become?"><p className="lead">Read about the work itself first. Then see the courses that lead there, in engineering, medical, and arts and science.</p></PageHead>
    <FilterForm action="/careers"><div className="field"><label htmlFor="q">Search careers</label><input id="q" name="q" type="search" defaultValue={q} className="input" /></div><div className="field"><label htmlFor="f">Field</label><select id="f" name="field" className="select" defaultValue={field}><option value="">All fields</option>{fields.map((f) => <option key={f}>{f}</option>)}</select></div><button className="btn" style={{ minHeight: 54 }}>Search</button></FilterForm>
    <p className="muted" style={{ marginBottom: 20 }} role="status">{rows.length} {rows.length === 1 ? "career" : "careers"}</p>
    {rows.length ? <div className="grid cols-3">{rows.map((c) => <article className="card" key={c.id}><span className="tag" style={{ alignSelf: "flex-start" }}>{c.field}</span><h3><Link href={`/careers/${c.slug}`}>{c.title}</Link></h3><p className="muted">{c.summary}</p><div className="foot"><SaveButton key={`${c.id}${saved.has(c.id)}`} type="career" id={c.id} saved={saved.has(c.id)} signedIn={!!u} /><CompareButton type="career" slug={c.slug} /></div></article>)}</div> : <Empty title="No careers match that search" action={<Link className="btn" href="/careers">Show all careers</Link>}>Try a simpler word, such as “design” or “health”.</Empty>}</>;
}
