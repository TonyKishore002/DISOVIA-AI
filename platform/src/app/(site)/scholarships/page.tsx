import type { Metadata } from "next";
import Link from "next/link";
import { FilterForm, SaveButton } from "@/components/client";
import { Checked } from "@/components/live";
import { Empty, PageHead, WindowTag } from "@/components/ui";
import { fmtDate, todayIST } from "@/lib/constants";
import { scholarshipStatus } from "@/lib/dates";
import { matchScholarship } from "@/lib/eligibility";
import { KIND, KIND_TAB } from "@/lib/live-text";
import { PATHS, STREAM_KEYS, isStream } from "@/lib/paths";
import { getSensitive } from "@/lib/server/profile";
import { listScholarships, savedIds } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Scholarships", description: "Scholarships, fee support and education loans for students in Tamil Nadu, with what each one is for, how to apply, dates and official links." };
const V = { likely: ["good", "Fits what you told us"], check: ["warn", "Check the conditions"], no: ["bad", "Does not match your details"] } as const;
const ORDER = { likely: 0, check: 1, no: 2 };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = "", show = "current", kind = "", stream = "" } = await searchParams, u = await getUser(), today = todayIST();
  const [all, saved, sens] = await Promise.all([listScholarships(q), savedIds(u?.id, "scholarship"), u ? getSensitive(u.id) : null]);
  const rows = all.filter((s) => (!(kind in KIND) || s.kind === kind) && (!isStream(stream) || !s.streams.length || s.streams.includes(stream))).map((s) => ({ s, w: scholarshipStatus(s, today), m: sens?.stored ? matchScholarship(s.rules, sens.data) : null }));
  const past = rows.filter((r) => r.w.status === "closed"), current = rows.filter((r) => r.w.status !== "closed");
  const list = (show === "closed" ? past : current).sort((a, b) => (a.m ? ORDER[a.m.verdict] : 0) - (b.m ? ORDER[b.m.verdict] : 0));
  const tab = (v: string, t: string) => <Link href={`/scholarships?${new URLSearchParams({ show: v, ...(q && { q }), ...(kind && { kind }), ...(stream && { stream }) })}`} aria-current={show === v ? "page" : undefined}>{t}</Link>;
  return <><PageHead eyebrow="Scholarships" title="Help with paying for college"><p className="lead">Scholarships and fee support from the central government, Tamil Nadu, trusts and companies. Open one to see what it is for and how to apply, step by step.</p><p><Link className="link" href="/updates">See which dates changed</Link></p></PageHead>
    <FilterForm action="/scholarships">{show === "closed" && <input type="hidden" name="show" value="closed" />}<div className="field"><label htmlFor="q">Search scholarships</label><input id="q" name="q" type="search" className="input" defaultValue={q} /></div><div className="field"><label htmlFor="k">Who gives it</label><select id="k" name="kind" className="select" defaultValue={kind}><option value="">Everyone</option>{Object.entries(KIND_TAB).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div><div className="field"><label htmlFor="s">Stream</label><select id="s" name="stream" className="select" defaultValue={stream}><option value="">All streams</option>{STREAM_KEYS.map((k) => <option key={k} value={k}>{PATHS[k].name}</option>)}</select></div><button className="btn" style={{ minHeight: 54 }}>Search</button></FilterForm>
    {!sens?.stored && <p className="notice" style={{ marginBottom: 24 }}>{u ? <>Want to see which ones fit you? <Link href="/profile#eligibility">Add optional details</Link> such as family income. They are stored encrypted.</> : <><Link href="/login?next=/scholarships">Sign in</Link> and add optional details to see which ones fit you.</>}</p>}
    <nav className="subnav" aria-label="Scholarship status">{tab("current", `Open or upcoming (${current.length})`)}{tab("closed", `Closed (${past.length})`)}</nav>
    {list.length ? <div className="grid cols-2">{list.map(({ s, w, m }) => <article className="card" key={s.id}><p className="row"><WindowTag {...w} /><span className="tag">{KIND[s.kind]}</span>{m && <span className={`tag ${V[m.verdict][0]}`}>{V[m.verdict][1]}</span>}</p><h3><Link href={`/scholarships/${s.slug}`}>{s.name}</Link></h3><p>{s.benefit}</p><p className="small muted">{s.provider}. {s.mode === "window" ? (!s.closesOn ? s.dateNote ?? "See the official page for the dates." : w.status === "closed" ? `Closed on ${fmtDate(s.closesOn)}.` : `Last date for students: ${fmtDate(s.closesOn)}.`) : s.mode === "admission" ? "You apply as part of admission." : "No fixed closing date on the official page."}</p><Checked at={s.checkedAt} /><div className="foot">{s.steps && <Link className="btn sm" href={`/scholarships/${s.slug}#apply`} aria-label={`How to apply for ${s.name}`}>How to apply</Link>}<SaveButton key={`${s.id}${saved.has(s.id)}`} type="scholarship" id={s.id} saved={saved.has(s.id)} signedIn={!!u} /></div></article>)}</div> : <Empty title="Nothing here" action={<Link className="btn" href="/scholarships">Show all scholarships</Link>}>{q || kind || stream ? "No scholarships match that search." : "There are no scholarships in this list right now."}</Empty>}
    <p className="muted small" style={{ marginTop: 32 }}>New schemes on the National Scholarship Portal are added by themselves. New ones from trusts and companies are looked for every day and shown after a person has read them. Small local trusts and single colleges also give scholarships that are not listed here, so ask your school and college too.</p></>;
}
