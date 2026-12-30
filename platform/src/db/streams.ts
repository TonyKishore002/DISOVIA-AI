import fs from "node:fs";
import path from "node:path";
import { eq, inArray, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/* eslint-disable @typescript-eslint/no-explicit-any -- the JSON file is produced by scripts/ingest */
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const KEY = "data:streams";

/** Adds the medical, and arts and science records. Existing records, edits and accounts are kept; running it again changes nothing. */
export async function addStreams(db: Db) {
  const d: any = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "streams.json"), "utf8")), at: string = d.version;
  const [done] = await db.select().from(t.settings).where(eq(t.settings.key, KEY));
  if (done) return null;
  return db.transaction(async (tx) => {
    await tx.insert(t.sources).values(d.sources.map((s: any) => ({ ...s, retrievedAt: at }))).onConflictDoNothing();
    const src = new Map((await tx.select({ id: t.sources.id, slug: t.sources.slug }).from(t.sources)).map((r) => [r.slug, r.id]));
    const sid = (s: string | null) => { if (!s) return null; const id = src.get(s); if (!id) throw new Error("Unknown source " + s); return id; };
    const facts: (typeof t.factSources.$inferInsert)[] = [];
    const fact = (entityType: t.EntityType, entityId: number, source: string | null, fields: string[], status: t.FactStatus = "official_source", note?: string) => { for (const field of fields) facts.push({ entityType, entityId, field, sourceId: sid(source), status, retrievedAt: at, note }); };

    const added = new Map((await tx.insert(t.courses).values(d.courses.map((c: any) => ({ slug: c.slug, name: c.name, award: c.award, field: c.field, stream: c.stream, description: c.description, helpfulSubjects: c.helpfulSubjects, durationYears: c.durationYears, eligibility: c.eligibility, note: c.note }))).onConflictDoNothing().returning({ id: t.courses.id, slug: t.courses.slug })).map((r) => [r.slug, r.id]));
    for (const c of d.courses) {
      const id = added.get(c.slug); if (!id) continue;
      fact("course", id, null, ["description"], "editorial");
      if (c.durationYears) fact("course", id, c.durationSource, ["duration"]);
      if (c.eligibility) fact("course", id, c.eligibilitySource, ["eligibility"]);
    }
    for (const [slug, v] of Object.entries<any>(d.updateCourses)) {
      const [c] = await tx.select().from(t.courses).where(eq(t.courses.slug, slug)); if (!c) continue;
      await tx.update(t.courses).set({ stream: v.stream, field: v.field, eligibility: c.eligibility ?? v.eligibility, durationYears: c.durationYears ?? v.durationYears }).where(eq(t.courses.id, c.id));
      if (!c.eligibility) fact("course", c.id, "dce-guidelines", ["eligibility"]);
      if (!c.durationYears) fact("course", c.id, "ugc-ccfup", ["duration"]);
    }
    const course = new Map((await tx.select({ id: t.courses.id, slug: t.courses.slug }).from(t.courses)).map((r) => [r.slug, r.id]));

    const college = new Map<string, number>();
    for (const part of chunk<any>(d.colleges, 200)) for (const r of await tx.insert(t.colleges).values(part.map((c) => ({
      slug: c.slug, name: c.name, officialName: c.name, address: c.address, district: c.district, institutionType: c.type, affiliation: c.affiliation, autonomous: c.autonomous, womenOnly: c.women, streams: c.streams, nirf: c.nirf, admissionNotes: c.admissionNotes ?? null,
      searchText: [c.name, c.district, c.address].filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, " "),
    }))).onConflictDoNothing().returning({ id: t.colleges.id, slug: t.colleges.slug })) college.set(r.slug, r.id);
    const programmes: (typeof t.collegeProgrammes.$inferInsert)[] = [];
    for (const c of d.colleges) {
      const id = college.get(c.slug); if (!id) continue;
      fact("college", id, c.source, ["name", ...(c.address ? ["address"] : []), ...(c.affiliation ? ["affiliation"] : [])]);
      if (c.nirf) fact("college", id, c.nirf.source, ["ranking"]);
      for (const s of new Set<string>(c.programmes.map((p: any) => p.source))) fact("college", id, s, ["programmes"]);
      for (const p of c.programmes) programmes.push({ collegeId: id, courseId: p.course ? course.get(p.course) ?? null : null, name: p.name, intake: p.intake, mode: p.mode ?? null, academicYear: p.year, sourceId: sid(p.source) });
    }
    for (const p of chunk(programmes, 800)) await tx.insert(t.collegeProgrammes).values(p);

    // New links go first; links that were already there are kept after them.
    const careers = await tx.select({ id: t.careers.id, slug: t.careers.slug }).from(t.careers).where(inArray(t.careers.slug, Object.keys(d.careerCourses)));
    for (const c of careers) {
      const have = await tx.select().from(t.careerCourses).where(eq(t.careerCourses.careerId, c.id)), ids: number[] = d.careerCourses[c.slug].map((s: string) => course.get(s)).filter(Boolean);
      const all = [...new Set([...ids, ...have.map((h) => h.courseId)])].slice(0, 8);
      if (have.length) await tx.delete(t.careerCourses).where(eq(t.careerCourses.careerId, c.id));
      if (all.length) await tx.insert(t.careerCourses).values(all.map((courseId, rank) => ({ careerId: c.id, courseId, rank })));
    }
    for (const e of d.exams) {
      const [r] = await tx.insert(t.exams).values({ slug: e.slug, name: e.name, body: e.body, kind: e.kind, cycle: e.cycle, summary: e.summary, eligibility: e.eligibility, pattern: e.pattern, syllabus: e.syllabus, syllabusUrl: null, fee: e.fee, events: [], fields: e.fields, note: e.note, officialUrl: e.url }).onConflictDoNothing().returning({ id: t.exams.id });
      if (!r) continue;
      fact("exam", r.id, e.source, ["eligibility", "pattern", ...(e.fee ? ["fee"] : [])]); fact("exam", r.id, e.source, ["dates"], "official_source", "No 2027 dates published when checked");
    }
    for (const f of chunk(facts, 800)) await tx.insert(t.factSources).values(f).onConflictDoNothing();
    await tx.insert(t.settings).values({ key: KEY, value: at });
    // BCA and BBA are taught in both engineering colleges and arts colleges.
    await tx.execute(sql`update ${t.colleges} set streams = '["engineering","arts"]'::jsonb where streams = '["engineering"]'::jsonb and exists (select 1 from ${t.collegeProgrammes} p join ${t.courses} c on c.id = p.course_id where p.college_id = ${t.colleges}.id and c.stream = 'arts')`);
    return { colleges: college.size, "college programmes": programmes.length, courses: added.size, sources: d.sources.length, exams: d.exams.length };
  });
}
