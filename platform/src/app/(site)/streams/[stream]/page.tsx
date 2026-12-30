import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clip } from "@/components/clip";
import { PageHead } from "@/components/ui";
import { PATHS, STREAM_KEYS, fmtYears, isStream } from "@/lib/paths";
import { streamOverview } from "@/lib/server/queries";
type P = { params: Promise<{ stream: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { stream: s } = await params; return isStream(s) ? { title: PATHS[s].title, description: PATHS[s].lead } : { title: "Not found" }; }
const nf = new Intl.NumberFormat("en-IN");
export default async function Page({ params }: P) {
  const { stream: s } = await params; if (!isStream(s)) notFound();
  const p = PATHS[s], { groups, careers, types, colleges } = await streamOverview(s);
  return <><div className="stream-hero"><PageHead eyebrow="Your stream" title={p.title}><p className="lead">{p.lead}</p><div className="row"><Link className="btn" href={`/courses?stream=${s}`}>See the courses</Link><Link className="btn ghost" href={`/colleges?stream=${s}`}>See {nf.format(colleges)} colleges</Link></div></PageHead><div className="pic"><Clip name={p.clip} /></div></div>
    <nav className="subnav" aria-label="Streams">{STREAM_KEYS.map((k) => <Link key={k} href={`/streams/${k}`} aria-current={k === s ? "page" : undefined}>{PATHS[k].title}</Link>)}</nav>
    <div className="stack-lg" style={{ gap: 72 }}><section className="grid cols-2"><div className="box"><h2 className="h3">Could it be you?</h2><p>{p.suits}</p><p><Link className="link" href="/assessment">Check with the career assessment</Link></p></div><div className="box"><h2 className="h3">What you usually need in school</h2><p>{p.groups}.</p><p className="muted small">Each course page lists its exact rules and where they come from.</p></div></section>
      <section className="stack"><h2>How admission works</h2><ol className="ai-picks">{p.routes.map((r, i) => <li key={r.name}><b aria-hidden="true">{i + 1}</b><div className="stack-sm"><Link className="h3" href={r.href}>{r.name}</Link><p>{r.text}</p></div></li>)}</ol></section>
      <section className="stack"><h2>Courses you can take</h2>{groups.map((g) => <details className="acc" key={g.field} open={groups.length < 4}><summary>{g.field} <span className="muted small">{g.rows.length} {g.rows.length === 1 ? "course" : "courses"}</span></summary><div><ul className="list">{g.rows.map((c) => <li key={c.slug} className="stack-sm" style={{ padding: "14px 0" }}><p><Link className="strong" href={`/courses/${c.slug}`}>{c.award === c.name ? c.name : `${c.award} ${c.name}`}</Link>{c.durationYears && <span className="muted small">, {fmtYears(c.durationYears)}</span>}</p><p className="muted small">{c.description}</p></li>)}</ul></div></details>)}</section>
      {careers.length > 0 && <section className="stack"><h2>Where it can lead</h2><div className="grid cols-3">{careers.map((c) => <article className="card" key={c.slug}><h3><Link href={`/careers/${c.slug}`}>{c.title}</Link></h3><p className="muted small">{c.summary}</p></article>)}</div></section>}
      <section className="stack"><h2>Colleges in Tamil Nadu</h2><p className="muted">Counted from official lists. Choose a type to see them.</p><div className="grid cols-4">{types.filter((x) => x.n).map((x) => <Link key={x.key} className="card" style={{ textDecoration: "none" }} href={`/colleges?stream=${s}&type=${x.key}`}><span className="big">{nf.format(x.n)}</span><span>{x.name}</span></Link>)}</div></section></div></>;
}
