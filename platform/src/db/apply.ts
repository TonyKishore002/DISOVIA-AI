import fs from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

type Entry = { source: string; dates?: string; lastSource?: string; steps: string[]; documents: string[] | null; last: t.ExamEvent[]; events?: t.ExamEvent[]; note?: string; eventSource?: string; fill?: { eligibility?: string[]; pattern?: string[]; syllabus?: string[]; fee?: string } };
type File = { version: string; sources: { slug: string; title: string; publisher: string; url: string; kind: string }[]; exam: { slug: string; name: string; body: string; kind: string; cycle: string; summary: string; eligibility: string[]; fields: string[]; events: t.ExamEvent[]; note: string; url: string; source: string }; apply: Record<string, Entry> };
const KEY = "data:apply";

/** Adds how to apply, papers to keep ready and last year's dates for each admission route. Values an administrator has filled in are kept; running it again changes nothing. */
export async function addApply(db: Db) {
  const [done] = await db.select().from(t.settings).where(eq(t.settings.key, KEY)); if (done) return null;
  const d: File = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "apply.json"), "utf8")), at = d.version;
  return db.transaction(async (tx) => {
    await tx.insert(t.sources).values(d.sources.map((s) => ({ ...s, retrievedAt: at }))).onConflictDoNothing();
    const src = new Map((await tx.select({ id: t.sources.id, slug: t.sources.slug }).from(t.sources)).map((r) => [r.slug, r.id]));
    const fact = async (id: number, source: string, field: string, status: t.FactStatus = "official_source", note?: string) => { const sourceId = src.get(source); if (!sourceId) throw new Error("Unknown source " + source); await tx.insert(t.factSources).values({ entityType: "exam", entityId: id, field, sourceId, status, retrievedAt: at, note }).onConflictDoNothing(); };
    const { url, source, ...x } = d.exam, [b] = await tx.insert(t.exams).values({ ...x, officialUrl: url }).onConflictDoNothing().returning({ id: t.exams.id });
    if (b) for (const f of ["dates", "eligibility"]) await fact(b.id, source, f);
    let n = 0;
    for (const [slug, a] of Object.entries(d.apply)) {
      const [e] = await tx.select().from(t.exams).where(eq(t.exams.slug, slug)); if (!e) continue;
      const set: Partial<typeof t.exams.$inferInsert> = {}, news = a.lastSource?.endsWith("-news");
      if (!e.steps) { set.steps = a.steps; await fact(e.id, a.source, "steps"); }
      if (!e.documents && a.documents) { set.documents = a.documents; await fact(e.id, a.source, "documents"); }
      if (!e.lastCycle.length && a.last.length) { set.lastCycle = a.last; await fact(e.id, a.lastSource ?? a.dates ?? a.source, "lastCycle", news ? "unverified" : "official_source", news ? "From a news report, not an official notice" : undefined); }
      for (const k of ["eligibility", "pattern", "syllabus", "fee"] as const) if (a.fill?.[k] && !e[k]) { Object.assign(set, { [k]: a.fill[k] }); await fact(e.id, a.source, k); }
      // Dates are refreshed only while no administrator has checked them.
      if (a.events) { const [mine] = await tx.select({ id: t.factSources.id }).from(t.factSources).where(and(eq(t.factSources.entityType, "exam"), eq(t.factSources.entityId, e.id), eq(t.factSources.field, "dates"), eq(t.factSources.status, "admin_verified"))); if (!mine) { set.events = a.events; set.note = a.note ?? null; await tx.update(t.factSources).set({ retrievedAt: at }).where(and(eq(t.factSources.entityType, "exam"), eq(t.factSources.entityId, e.id), eq(t.factSources.field, "dates"))); } }
      if (Object.keys(set).length) { await tx.update(t.exams).set({ ...set, updatedAt: new Date() }).where(eq(t.exams.id, e.id)); n++; }
    }
    await tx.insert(t.settings).values({ key: KEY, value: at });
    return { "application guides": n };
  });
}
