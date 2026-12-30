import Link from "next/link";
import type { LiveUpdate } from "@/lib/server/live";
import { updateLine, when } from "@/lib/live-text";
import { Ext } from "./ui";
export const Dot = () => <i className="live-dot" aria-hidden="true" />;
/** Shown only when the website itself has read the date on the official page. */
export const Checked = ({ at }: { at: Date | null }) => at ? <p className="checked small"><Dot />Dates read on the application website {when(at)}</p> : null;
const TAG = { applied: ["good", "Updated"], review: ["warn", "Waiting for our check"] } as const;
export function Changes({ rows, now }: { rows: LiveUpdate[]; now?: boolean }) {
  return <ul className="list changes">{rows.map((u) => <li key={u.id} className="stack-sm"><p className="row"><span className={`tag ${u.kind === "scheme" ? "blue" : TAG[u.status as "applied" | "review"][0]}`}>{u.kind === "scheme" ? "New scholarship" : TAG[u.status as "applied" | "review"][1]}</span><span className="muted small">Seen {when(u.createdAt)}</span></p>
    {!now && <p>{u.href ? <Link className="strong" href={u.href}>{u.title}</Link> : <span className="strong">{u.title}</span>}</p>}<p>{updateLine(u)}</p>
    {u.kind === "page" && u.quotes.length > 0 && <details><summary className="small link">See the new lines</summary><ul className="bullets small quotes">{u.quotes.slice(0, 6).map((q) => <li key={q} lang="und">{q.slice(0, 220)}</li>)}</ul></details>}
    <p className="small"><Ext href={u.url}>Open the page we read</Ext></p></li>)}</ul>;
}
/** On an exam or scholarship page: news from its official page that a person has not checked yet. */
export function JustSeen({ rows }: { rows: LiveUpdate[] }) {
  const open = rows.filter((r) => r.status === "review").slice(0, 3);
  return open.length ? <section className="box seen" aria-labelledby="seen-h"><h2 className="h3" id="seen-h"><Dot />Just seen on the official website</h2><Changes rows={open} now /></section> : null;
}
