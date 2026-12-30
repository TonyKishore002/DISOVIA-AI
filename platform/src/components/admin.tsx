"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { ADMIN_FIELDS } from "@/lib/admin-fields";
import type { EntityType } from "@/db/schema";
import { Field, Status, post, send, useSubmit } from "./client";

export type SourceOpt = { id: number; label: string };
const NAV = [["/admin", "Overview"], ["/admin/data", "Records"], ["/admin/sources", "Sources"], ["/admin/updates", "Live updates"], ["/admin/reviews", "Reviews"], ["/admin/corrections", "Corrections"], ["/admin/students", "Students"], ["/admin/ai", "Connect AI"], ["/admin/imports", "Cut-off import"], ["/admin/log", "Activity"], ["/admin/newsletter", "Newsletter list"]];
export function AdminNav() { const p = usePathname(); return <nav className="subnav" aria-label="Admin">{NAV.map(([h, t]) => <Link key={h} href={h} aria-current={p === h || (h !== "/admin" && p.startsWith(h + "/")) ? "page" : undefined}>{t}</Link>)}</nav>; }
type Result = Record<string, unknown>;
/** Messages after an action. Server pages pass the name, because functions cannot be sent to the browser. */
const SHOW = {
  sync: (x: Result) => `${x.total} programmes read from AICTE. ${x.added} added or changed, ${x.removed} removed or replaced.`,
  check: (r: Result) => (r.results as { result: string }[])[0].result,
  checkMany: (r: Result) => { const x = r.results as { result: string }[]; return `Checked ${x.length}. ${x.filter((y) => y.result.startsWith("The page has changed")).length} changed, ${x.filter((y) => !/^(No change|Reached|The page has changed)/.test(y.result)).length} could not be read.`; },
  live: (r: Result) => `Read ${r.dates} scholarship dates and ${r.pages} pages. ${r.applied} dates changed, ${r.schemes} new schemes, ${r.failed} could not be read.`,
  outdate: (r: Result) => `${r.facts} facts marked.`,
  reset: (r: Result) => `Works once, for 24 hours. Send it privately: ${r.link}`,
};
/** One button that sends a request, then refreshes the page. */
export function Act({ method = "POST", url, body, children, ask, className = "btn ghost sm", show }: { method?: string; url: string; body?: object; children: ReactNode; ask?: string; className?: string; show?: keyof typeof SHOW }) {
  const s = useSubmit(), router = useRouter(), [sure, setSure] = useState(false);
  const run = () => s.run(async () => { const r = await send(method, url, body ?? {}); setSure(false); router.refresh(); return show && SHOW[show](r); });
  return <span className="row">{sure ? <><span className="small">{ask}</span><button className="btn danger sm" disabled={s.busy} onClick={run}>Yes</button><button className="btn ghost sm" onClick={() => setSure(false)}>No</button></> : <button className={className} disabled={s.busy} onClick={() => (ask ? setSure(true) : run())}>{s.busy ? "Working" : children}</button>}<Status error={s.error} ok={s.ok} /></span>;
}
export function SourceSelect({ sources, error, ...p }: { sources: SourceOpt[]; error?: string; value?: string; onChange?: (v: string) => void; name?: string }) {
  return <Field label="Official source you checked" hint={<>Not in the list? <Link href="/admin/sources#add">Add it first</Link>.</>} error={error}>{(f) => <select {...f} className="select" name={p.name} {...(p.onChange ? { value: p.value, onChange: (e) => p.onChange!(e.target.value) } : { defaultValue: "" })}><option value="">Choose a source</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>}</Field>;
}
export function RecordForm({ type, id, initial, published, sources, warn }: { type: EntityType; id: number | null; initial: Record<string, string>; published: boolean; sources: SourceOpt[]; warn?: string }) {
  const [v, set] = useState(initial), [pub, setPub] = useState(published), [src, setSrc] = useState(""), [note, setNote] = useState(""), s = useSubmit(), router = useRouter();
  const changed = ADMIN_FIELDS[type].filter((f) => v[f.key] !== initial[f.key]), needs = changed.some((f) => f.fact && !f.editorial && v[f.key].trim());
  return <form className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); s.run(async () => {
    const r = await post<{ id: number; changed: string[] }>("/api/admin/records", { type, id, values: Object.fromEntries((id ? changed : ADMIN_FIELDS[type]).map((f) => [f.key, v[f.key]])), published: pub, sourceId: src ? Number(src) : null, note: note || undefined });
    if (!id) router.push(`/admin/data/${type}/${r.id}`); else router.refresh(); return r.changed.length ? `Saved ${r.changed.length} ${r.changed.length === 1 ? "change" : "changes"}.` : "Saved.";
  }); }}>{warn && <p className="notice">{warn}</p>}
    {ADMIN_FIELDS[type].map((f) => <Field key={f.key} label={f.label + (f.required ? "" : " (optional)")} hint={f.hint ?? (f.kind === "lines" ? "One on each line." : f.kind === "slugs" ? `One on each line, from: ${f.options!.join(", ")}` : undefined)} error={s.fields[f.key]}>{(p) => { const b = { ...p, value: v[f.key], onChange: (e: { target: { value: string } }) => set({ ...v, [f.key]: e.target.value }) };
      return f.kind === "select" || f.kind === "yesno" ? <select {...b} className="select"><option value="">{f.required ? "Choose" : "Information unavailable"}</option>{(f.kind === "yesno" ? ["yes", "no"] : f.options!).map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}</select> : ["long", "lines", "slugs", "events", "semesters", "links", "json"].includes(f.kind) ? <textarea {...b} className="textarea" rows={f.kind === "semesters" ? 12 : 4} spellCheck={f.kind === "long" || f.kind === "lines"} /> : <input {...b} className="input" type={f.kind === "date" ? "date" : "text"} inputMode={f.kind === "int" ? "numeric" : undefined} />; }}</Field>)}
    <div className="box tint stack" style={{ position: "sticky", bottom: 12 }}><label className="check"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /><span>Show this to students</span></label>{(needs || s.fields.sourceId) && <><SourceSelect sources={sources} value={src} onChange={setSrc} error={s.fields.sourceId} /><Field label="Note about the source (optional)">{(p) => <input {...p} className="input" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} />}</Field></>}<Status error={s.error} ok={s.ok} /><div className="row"><button className="btn" disabled={s.busy}>{s.busy ? "Saving" : id ? "Save changes" : "Create"}</button><span className="small">{changed.length ? `${changed.length} not saved: ${changed.map((f) => f.label.toLowerCase()).slice(0, 4).join(", ")}` : ""}</span></div></div></form>;
}
/** A short form whose named inputs are sent as JSON. */
export function QuickForm({ url, extra, children, button, done, reset = true }: { url: string; extra?: object; children: (f: Record<string, string>) => ReactNode; button: string; done: string; reset?: boolean }) {
  const s = useSubmit(), router = useRouter(), ref = useRef<HTMLFormElement>(null);
  return <form ref={ref} className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); s.run(async () => { await post(url, { ...d, ...extra }); if (reset) ref.current?.reset(); router.refresh(); return done; }); }}>{children(s.fields)}<Status error={s.error} ok={s.ok} /><div><button className="btn" disabled={s.busy}>{button}</button></div></form>;
}
const Text = ({ name, label, error, ...r }: { name: string; label: string; error?: string; hint?: string; value?: string; type?: string }) => <Field label={label} hint={r.hint} error={error}>{(p) => <input {...p} className="input" name={name} defaultValue={r.value} type={r.type} />}</Field>;
export function SourceForm({ id, title, publisher, address, kind }: { id?: number; title?: string; publisher?: string; address?: string; kind?: string }) {
  const kinds = ["web page", "PDF", "public dashboard", "letter or email"];
  return <QuickForm url="/api/admin/sources" extra={id ? { id } : {}} button={id ? "Save source" : "Add source"} done="Saved." reset={!id}>{(f) => <><Text name="title" label="Title of the page or document" value={title} error={f.title} /><div className="form-row"><Text name="publisher" label="Published by" value={publisher} error={f.publisher} /><Field label="Kind" error={f.kind}>{(p) => <select {...p} className="select" name="kind" defaultValue={kinds.includes(kind ?? "") ? kind : kind?.startsWith("PDF") ? "PDF" : "web page"}>{kinds.map((k) => <option key={k}>{k}</option>)}</select>}</Field></div><Text name="url" label="Web address" value={address} error={f.url} /></>}</QuickForm>;
}
export function FeeForm({ collegeId, sources }: { collegeId: number; sources: SourceOpt[] }) {
  return <QuickForm url={`/api/admin/colleges/${collegeId}/fees`} button="Add fee" done="Fee added.">{(f) => <><div className="form-row"><Text name="programme" label="Programme" error={f.programme} /><Text name="category" label="Who pays this" hint="For example: Government quota" error={f.category} /></div><div className="form-row"><Text name="perYear" label="Per year (₹)" error={f.perYear} /><Text name="firstPayment" label="First payment (₹, optional)" error={f.firstPayment} /></div><div className="form-row"><Text name="academicYear" label="Academic year" hint="For example: 2026-27" error={f.academicYear} /><Text name="note" label="Note (optional)" error={f.note} /></div><SourceSelect sources={sources} name="sourceId" error={f.sourceId} /></>}</QuickForm>;
}
export function ProgrammeForm({ collegeId, sources, courses }: { collegeId: number; sources: SourceOpt[]; courses: { slug: string; label: string }[] }) {
  return <QuickForm url={`/api/admin/colleges/${collegeId}/programmes`} button="Add programme" done="Programme added.">{(f) => <><div className="form-row"><Text name="name" label="Programme name" error={f.name} /><Field label="Linked course page (optional)">{(p) => <select {...p} className="select" name="course"><option value="">None</option>{courses.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</select>}</Field></div><div className="form-row"><Text name="intake" label="Approved places (optional)" error={f.intake} /><Text name="academicYear" label="Academic year" hint="For example: 2026-27" error={f.academicYear} /></div><SourceSelect sources={sources} name="sourceId" error={f.sourceId} /></>}</QuickForm>;
}
export function ModerateReview({ id, status, reported }: { id: number; status: string; reported: boolean }) {
  const s = useSubmit(), router = useRouter(), [note, setNote] = useState("");
  const go = (action: string) => s.run(async () => { await send("PATCH", `/api/admin/reviews/${id}`, { action, note: note || undefined }); router.refresh(); });
  return <div className="stack-sm"><Field label="Reason, shown to the student if you do not publish it" error={s.fields.note}>{(p) => <input {...p} className="input" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} />}</Field><div className="row">{status !== "approved" && <button className="btn sm" disabled={s.busy} onClick={() => go("approve")}>Publish</button>}{status !== "rejected" && <button className="btn danger sm" disabled={s.busy} onClick={() => go("reject")}>{status === "approved" ? "Take down" : "Do not publish"}</button>}{reported && <button className="btn ghost sm" disabled={s.busy} onClick={() => go("dismiss")}>Keep it and close reports</button>}</div><Status error={s.error} /></div>;
}
export function CutoffForm({ sources }: { sources: SourceOpt[] }) {
  const s = useSubmit(), [src, setSrc] = useState(""), [csv, setCsv] = useState(""), router = useRouter();
  return <form className="form box" method="post" noValidate onSubmit={(e) => { e.preventDefault(); s.run(async () => { const r = await post<{ imported: number }>("/api/admin/cutoffs", { csv, sourceId: src }); router.refresh(); return `Imported ${r.imported} rows.`; }); }}><Field label="CSV file" error={s.fields.csv}>{(p) => <input {...p} className="input" type="file" accept=".csv,text/csv" onChange={async (e) => setCsv(await e.target.files?.[0]?.text() ?? "")} />}</Field><SourceSelect sources={sources} value={src} onChange={setSrc} error={s.fields.sourceId} /><Status error={s.error} ok={s.ok} /><div><button className="btn" disabled={s.busy || !csv}>Check and import</button></div></form>;
}
