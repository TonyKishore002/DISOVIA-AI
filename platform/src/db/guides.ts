import fs from "node:fs";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

type Base = { kind: t.ScholarshipKind; streams: t.Stream[]; purpose: string; steps: string[]; reader: t.Reader | null; stepsSource?: string; documents?: string[] };
type New = Base & { slug: string; name: string; provider: string; summary: string; benefit: string; eligibility: string[]; rules: t.ScholarshipRules; documents: string[]; mode: "window" | "admission" | "ongoing"; opensOn: string | null; closesOn: string | null; dateNote?: string; applyUrl: string; source: string; datesSource?: string; datesUnverified?: boolean; unverified?: boolean };
export type GuideFile = { version: string; sources: { slug: string; title: string; publisher: string; url: string; kind: string }[]; scholarships: New[]; existing: Record<string, Base>; exams: Record<string, string>; courses: Record<string, { purpose: string; workplaces: string[]; further: string }>; nspNotForUs: string[] };
export const readGuides = (): GuideFile => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "guides.json"), "utf8"));
const KEY = "data:guides", TRUSTS = "data:trusts";
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
async function facts(tx: Tx, at: string, sources: GuideFile["sources"]) {
  await tx.insert(t.sources).values(sources.map((s) => ({ ...s, retrievedAt: at }))).onConflictDoNothing();
  const src = new Map((await tx.select({ id: t.sources.id, slug: t.sources.slug }).from(t.sources)).map((r) => [r.slug, r.id]));
  const fact = async (entityType: t.EntityType, entityId: number, field: string, source: string | null, status: t.FactStatus, note?: string) => {
    const sourceId = source ? src.get(source) : null; if (sourceId === undefined) throw new Error("Unknown source " + source);
    const [has] = await tx.select({ id: t.factSources.id }).from(t.factSources).where(and(eq(t.factSources.entityType, entityType), eq(t.factSources.entityId, entityId), eq(t.factSources.field, field), sourceId ? eq(t.factSources.sourceId, sourceId) : sql`${t.factSources.sourceId} is null`));
    if (!has) await tx.insert(t.factSources).values({ entityType, entityId, field, sourceId, status, retrievedAt: sourceId ? at : null, note });
  };
  const explain = async (id: number, x: Base) => { await fact("scholarship", id, "purpose", null, "editorial"); await fact("scholarship", id, "steps", x.stepsSource ?? null, x.stepsSource ? "official_source" : "editorial"); };
  const add = async (list: New[]) => {
    let added = 0;
    for (const s of list) {
      const { source, datesSource, datesUnverified, unverified, stepsSource: _s, ...row } = s, [r] = await tx.insert(t.scholarships).values(row).onConflictDoNothing().returning({ id: t.scholarships.id });
      if (!r) continue;
      added++;
      const st: t.FactStatus = unverified ? "unverified" : "official_source", note = unverified ? "From a guide on another website, because the department’s own page does not show it" : undefined;
      for (const f of ["benefit", "eligibility"]) await fact("scholarship", r.id, f, source, st, note);
      await fact("scholarship", r.id, "documents", null, "editorial");
      if (s.reader?.type === "nsp") await fact("scholarship", r.id, "dates", "nsp-list", "official_source");
      else if (s.opensOn || s.closesOn) await fact("scholarship", r.id, "dates", datesSource ?? source, datesUnverified ? "unverified" : "official_source");
      await explain(r.id, s);
    }
    return added;
  };
  return { fact, explain, add };
}
/** Adds scholarships from companies and trusts. Running it again changes nothing. */
export async function addTrusts(db: Db) {
  const [done] = await db.select().from(t.settings).where(eq(t.settings.key, TRUSTS)); if (done) return null;
  const d: Pick<GuideFile, "version" | "sources" | "scholarships"> = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "trusts.json"), "utf8"));
  return db.transaction(async (tx) => { const n = await (await facts(tx, d.version, d.sources)).add(d.scholarships); await tx.insert(t.settings).values({ key: TRUSTS, value: d.version }); return { "company and trust scholarships": n }; });
}

/** Adds more scholarships, how to apply for each one, and what every course, exam and scholarship is for. Values that are already there are kept; running it again changes nothing. */
export async function addGuides(db: Db) {
  const [done] = await db.select().from(t.settings).where(eq(t.settings.key, KEY)); if (done) return null;
  const d = readGuides(), at = d.version;
  return db.transaction(async (tx) => {
    const { fact, explain, add } = await facts(tx, at, d.sources), added = await add(d.scholarships);
    for (const [slug, x] of Object.entries(d.existing)) {
      const [e] = await tx.select().from(t.scholarships).where(eq(t.scholarships.slug, slug)); if (!e) continue;
      await tx.update(t.scholarships).set({ kind: x.kind, streams: x.streams, purpose: e.purpose ?? x.purpose, steps: e.steps ?? x.steps, reader: x.reader, documents: e.documents ?? x.documents ?? null, updatedAt: new Date() }).where(eq(t.scholarships.id, e.id));
      if (!e.documents && x.documents) await fact("scholarship", e.id, "documents", null, "editorial");
      if (!e.steps) await explain(e.id, x);
    }
    for (const [slug, purpose] of Object.entries(d.exams)) { const [e] = await tx.update(t.exams).set({ purpose }).where(and(eq(t.exams.slug, slug), sql`${t.exams.purpose} is null`)).returning({ id: t.exams.id }); if (e) await fact("exam", e.id, "purpose", null, "editorial"); }
    for (const [slug, x] of Object.entries(d.courses)) { const [c] = await tx.update(t.courses).set(x).where(and(eq(t.courses.slug, slug), sql`${t.courses.purpose} is null`)).returning({ id: t.courses.id }); if (c) await fact("course", c.id, "purpose", null, "editorial"); }
    await tx.insert(t.settings).values({ key: KEY, value: at });
    return { scholarships: added, "course explanations": Object.keys(d.courses).length };
  });
}
