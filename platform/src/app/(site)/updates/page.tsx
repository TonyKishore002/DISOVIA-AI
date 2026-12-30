import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { Changes, Dot } from "@/components/live";
import { Empty, Fact, PageHead } from "@/components/ui";
import { getDb } from "@/db/client";
import { scholarships, sources } from "@/db/schema";
import { when } from "@/lib/live-text";
import { everyHours, lastRun, liveOn, recentUpdates } from "@/lib/server/live";
export const metadata: Metadata = { title: "Live updates", description: "What changed on the official websites we follow, and when we last looked." };
export default async function Page() {
  const db = await getDb();
  const [last, rows, [s], [p]] = await Promise.all([lastRun(), recentUpdates({ days: 60, limit: 60 }),
    db.select({ n: sql<number>`count(*) filter (where ${scholarships.reader} is not null)::int`, all: sql<number>`count(*)::int` }).from(scholarships).where(sql`published`),
    db.select({ n: sql<number>`count(*)::int`, day: sql<number>`count(*) filter (where ${sources.lastCheckedAt} > now() - interval '36 hours')::int` }).from(sources)]);
  const done = rows.filter((r) => r.status === "applied" && r.href), wait = rows.filter((r) => r.status === "review" && (r.href || r.kind === "page"));
  return <><PageHead eyebrow="Live updates" title="What changed, and when"><p className="lead">{liveOn() ? `This website visits the official pages by itself, about every ${everyHours()} hours. When a scholarship’s dates move, the page here moves too.` : "Changes we have seen on the official pages we follow."}</p><p className={liveOn() ? "checked" : "muted"}>{liveOn() && <Dot />}{!liveOn() ? "Automatic updates are switched off on this server." : last ? `Last visit: ${when(last.at)}` : "The first visit has not finished yet."}</p></PageHead>
    <div className="stack-lg">
      <dl className="facts"><Fact label="Scholarships whose dates are read automatically">{`${s.n} of ${s.all}`}</Fact><Fact label="Official pages we follow">{p.n}</Fact><Fact label="Opened in the last day and a half">{p.day}</Fact>{last && <Fact label="Could not be read last time">{`${last.failed}. We try again on the next visit.`}</Fact>}</dl>
      <section className="stack"><h2>Updated on this website</h2>{done.length ? <Changes rows={done} /> : <Empty title="No changes in the last two months">When an official date moves, it shows here.</Empty>}</section>
      {wait.length > 0 && <section className="stack"><h2>Seen, but not checked yet</h2><p className="muted">These come straight from the official pages. A person has to read them before we change our facts.</p><Changes rows={wait} /></section>}
      <section className="stack prose"><h2>How this works</h2><ul><li>Scholarship dates: read from the National Scholarship Portal and the providers’ pages, then put on the page straight away.</li><li>Exam dates and rules: we watch the official pages and show you what is new. A person confirms it before it becomes a fact here.</li><li>College lists, fees and syllabuses: these come from yearly documents. We follow the pages, and a person replaces the facts when a new document is published.</li><li>If an official website is closed or slow, we keep the last date we read and say when that was.</li></ul><p><Link className="link" href="/sources">See every source</Link></p></section>
    </div></>;
}
