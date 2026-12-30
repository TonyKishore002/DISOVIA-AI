import type { Metadata } from "next";
import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import { factSources, sources } from "@/db/schema";
import { STATUS } from "@/components/facts";
import { Ext, PageHead } from "@/components/ui";
import { fmtDate } from "@/lib/constants";
export const metadata: Metadata = { title: "Our sources", description: "Every official source used on Disovia, and what each label means." };
export default async function Page() {
  const db = await getDb();
  const [rows, counts] = await Promise.all([db.select({ s: sources, n: sql<number>`(select count(*)::int from ${factSources} f where f.source_id = ${ref(sources.id)})` }).from(sources).orderBy(asc(sources.publisher), asc(sources.title)), db.select({ st: factSources.status, n: sql<number>`count(*)::int` }).from(factSources).groupBy(factSources.status)]);
  const syl = rows.filter((r) => r.s.slug.startsWith("au-syl")), rest = rows.filter((r) => !r.s.slug.startsWith("au-syl"));
  const li = ({ s, n }: (typeof rows)[number]) => <li key={s.id}><Ext href={s.url} className="strong">{s.title}</Ext><p className="muted small">{s.publisher}. {s.retrievedAt ? `Read on ${fmtDate(s.retrievedAt)}. ` : ""}{s.verifiedAt ? `Checked by an administrator on ${fmtDate(s.verifiedAt)}. ` : ""}Supports {n} {n === 1 ? "fact" : "facts"}.{s.changed && " The page has changed since we read it, so we are reviewing it."}</p></li>;
  return <><PageHead eyebrow="Our sources" title="Where our facts come from"><p className="lead">Each important fact carries its source, the date we read it, and how far it has been checked. If we cannot confirm something, we show “Information unavailable”.</p></PageHead>
    <div className="stack-lg"><section className="stack"><h2>What the labels mean</h2><dl className="facts">{(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((k) => <div key={k}><dt><span className={`tag ${STATUS[k][0]}`}>{STATUS[k][1]}</span></dt><dd className="small">{new Intl.NumberFormat("en-IN").format(counts.find((c) => c.st === k)?.n ?? 0)} facts</dd></div>)}</dl><p className="prose">Scholarship dates can be updated by the website itself, straight from the official page. AI may point out new dates on an official page, but a signed-in administrator has to confirm them. Nothing is marked as checked because an AI wrote it. <Link className="link" href="/updates">See what changed</Link></p></section>
    <section className="stack"><h2>What we do not have yet</h2><ul className="bullets prose"><li>Fees for most colleges. We show them only where we found an official fee document.</li><li>TNEA closing marks. The official page is protected against automated reading, so we link to it instead.</li><li>NAAC and NBA accreditation, and facilities.</li><li>Law, agriculture, fisheries and veterinary colleges.</li><li>Seats and fees at deemed medical universities. We list the ones ranked by NIRF, without seats.</li><li>Syllabus documents for medical and arts and science degrees.</li><li>Websites for medical, and arts and science colleges. The official lists do not print them.</li><li>A printed year for arts and science courses. The directorate’s list does not show one.</li></ul></section>
    <section className="stack"><h2>Main sources</h2><ul className="list">{rest.map(li)}</ul></section><section className="stack"><h2>Syllabus documents</h2><details className="acc"><summary>{syl.length} Anna University syllabus files</summary><div><ul className="list">{syl.map(li)}</ul></div></details></section></div></>;
}
