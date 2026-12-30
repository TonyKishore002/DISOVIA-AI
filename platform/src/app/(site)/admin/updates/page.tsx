import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Act } from "@/components/admin";
import { Empty, Ext } from "@/components/ui";
import { getDb } from "@/db/client";
import { dataUpdates as U } from "@/db/schema";
import { updateLine, when } from "@/lib/live-text";
import { everyHours, lastRun, liveOn } from "@/lib/server/live";
import { requireAdmin } from "@/lib/server/session";
const F = { review: ["To check", ["review"]], applied: ["Put on the site", ["applied"]], done: ["Dismissed or undone", ["dismissed", "undone"]] } as const;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const p = await searchParams, show = (p.show in F ? p.show : "review") as keyof typeof F;
  const [rows, last] = await Promise.all([(await getDb()).select().from(U).where(and(inArray(U.status, [...F[show][1]]))).orderBy(desc(U.createdAt), desc(U.id)).limit(100), lastRun()]);
  return <div className="stack"><div className="row between"><h1>Live updates</h1><Act url="/api/admin/updates" className="btn" show="live">Update now</Act></div>
    <p className="muted">{liveOn() ? `The website checks by itself about every ${everyHours()} hours, while the server is running.` : "Automatic checks are switched off (LIVE_UPDATES=off). You can still run one here."} {last ? `Last run ${when(last.at)}: ${last.dates} scholarship dates and ${last.pages} pages read, ${last.applied} changed, ${last.schemes} new government schemes added, ${last.found ?? 0} new trust scholarships to check, ${last.failed} could not be read.` : "It has not run yet."}</p>
    <nav className="row" aria-label="Filter">{Object.entries(F).map(([k, [l]]) => <Link key={k} className={`btn sm ${k === show ? "" : "ghost"}`} href={`/admin/updates?show=${k}`} aria-current={k === show ? "page" : undefined}>{l}</Link>)}</nav>
    {rows.length ? <ul className="list">{rows.map((u) => { const url = `/api/admin/updates/${u.id}`; return <li key={u.id} className="stack-sm">
      <p>{u.entityType ? <Link className="strong" href={`/admin/data/${u.entityType}/${u.entityId}`}>{u.title}</Link> : <span className="strong">{u.title}</span>} <span className="muted small">{u.by === "ai" ? "Read by AI, " : ""}seen {when(u.createdAt)}</span></p><p>{updateLine(u)}</p>
      {u.quotes.length > 0 && <ul className="bullets small muted">{u.quotes.slice(0, 12).map((q, i) => <li key={i}>{q.slice(0, 260)}</li>)}</ul>}<p className="small"><Ext href={u.url}>{u.url.includes("buddy4study") ? "Open the scholarship page" : "Open the official page"}</Ext></p>
      <div className="row">{u.status === "review" ? u.kind === "page" ? <Act method="PATCH" url={url} body={{ decision: "dismiss" }}>I have read it</Act> : <><Act method="PATCH" url={url} body={{ decision: "apply" }}>{u.kind === "scheme" ? "Correct, show it" : "Correct, use it"}</Act><Act method="PATCH" url={url} body={{ decision: "dismiss" }}>Not correct</Act></> : u.status === "applied" && u.kind !== "page" ? <Act method="PATCH" url={url} body={{ decision: "undo" }} ask={u.kind === "scheme" ? "Hide this scholarship again?" : "Put the old dates back?"}>Undo</Act> : <span className="tag">{u.status === "undone" ? "Undone" : "Dismissed"}</span>}</div></li>; })}</ul> : <Empty title={show === "review" ? "Nothing to check" : "Nothing here"} />}</div>;
}
