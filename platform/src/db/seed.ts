import fs from "node:fs";
import path from "node:path";
import { count } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/* eslint-disable @typescript-eslint/no-explicit-any -- the JSON files are produced by scripts/ingest */
const load = (n: string): any => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", n + ".json"), "utf8"));
const chunk = <T,>(a: T[], n = 400) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Loads the official-source dataset once. It never overwrites a catalogue that already has data. */
export async function seed(db: Db) {
  const [{ n }] = await db.select({ n: count() }).from(t.colleges);
  if (n) return null;
  const d = Object.fromEntries(["sources", "colleges", "courses", "careers", "scholarships", "exams", "fees", "meta"].map((k) => [k, load(k)]));
  const at: string = d.meta.retrievedAt;
  return db.transaction(async (tx) => {
    const src = new Map((await tx.insert(t.sources).values(d.sources.map((s: any) => ({ ...s, retrievedAt: at }))).returning({ id: t.sources.id, slug: t.sources.slug })).map((r) => [r.slug, r.id]));
    const sid = (s: string | null | undefined) => { if (!s) return null; const id = src.get(s); if (!id) throw new Error("Unknown source " + s); return id; };
    const facts: (typeof t.factSources.$inferInsert)[] = [];
    const fact = (entityType: t.EntityType, entityId: number, source: string | null, fields: string[], status: t.FactStatus = "official_source", note?: string) => { for (const field of fields) facts.push({ entityType, entityId, field, sourceId: sid(source), status, retrievedAt: at, note }); };

    const course = new Map((await tx.insert(t.courses).values(d.courses.map((c: any) => ({ slug: c.slug, name: c.name, officialName: c.officialName, award: c.award, field: c.field, description: c.description, helpfulSubjects: c.helpfulSubjects, durationYears: c.durationYears, eligibility: c.eligibility, curriculum: c.curriculum, syllabusUrl: c.syllabusUrl, note: c.note }))).returning({ id: t.courses.id, slug: t.courses.slug })).map((r) => [r.slug, r.id]));
    for (const c of d.courses) {
      const id = course.get(c.slug)!;
      fact("course", id, null, ["description"], "editorial");
      if (c.durationYears) fact("course", id, c.durationSource, ["duration"]);
      if (c.eligibility) fact("course", id, c.eligibilitySource, ["eligibility"]);
      if (c.curriculum.length) fact("course", id, c.syllabusSource, ["curriculum"]);
    }

    const college = new Map<string, number>(), byCode = new Map<string, number>();
    const tidy: Record<string, string> = { "Private-Self Financing": "Private, self-financing", "Deemed to be University(Pvt)": "Deemed university (private)", "Deemed to be University(Govt)": "Deemed university (government)", "Govt aided": "Government-aided" };
    for (const part of chunk<any>(d.colleges, 200)) for (const r of await tx.insert(t.colleges).values(part.map((c) => ({
      slug: c.slug, name: c.name, officialName: c.officialName, address: c.address, district: c.district, lat: c.lat, lng: c.lng, website: c.website, tneaCode: c.tneaCode, aicteId: c.aicteId,
      category: c.category, institutionType: tidy[c.institutionType] ?? c.institutionType ?? (c.category?.startsWith("SELF") ? "Private, self-financing" : c.category), affiliation: c.affiliation, autonomous: c.autonomous, womenOnly: c.womenOnly, inTnea: c.tnea,
      ugIntake: c.ugIntake, ugAdmitted: c.ugAdmitted, nirf: c.nirf ?? null, searchText: [c.name, c.officialName, c.aicteName, c.district, c.tneaCode].filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, " "),
    }))).returning({ id: t.colleges.id, slug: t.colleges.slug, code: t.colleges.tneaCode })) { college.set(r.slug, r.id); if (r.code) byCode.set(r.code, r.id); }

    const programmes: (typeof t.collegeProgrammes.$inferInsert)[] = [];
    for (const c of d.colleges) {
      const id = college.get(c.slug)!;
      fact("college", id, c.source, ["name", ...(c.address ? ["address"] : []), ...(c.ugIntake ? ["intake"] : [])]);
      if (c.district) fact("college", id, c.districtSource, ["district"]);
      if (c.website) fact("college", id, c.source, ["website"], c.category === "Centrally funded institute" ? "unverified" : "official_source");
      if (c.affiliation && c.aicteId) fact("college", id, "aicte-dashboard", ["affiliation"]);
      if (c.nirf) fact("college", id, c.nirf.source, ["ranking"], "official_source", c.nirf.note);
      if (c.programmes.length) fact("college", id, "aicte-dashboard", ["programmes"]);
      for (const p of c.programmes) programmes.push({ collegeId: id, courseId: p.course ? course.get(p.course)! : null, name: p.name, intake: p.intake, mode: p.mode, shift: p.shift, academicYear: "2026-27", sourceId: sid("aicte-dashboard") });
    }
    for (const p of chunk(programmes, 800)) await tx.insert(t.collegeProgrammes).values(p);
    // The official circulars give amounts per semester; a year is two semesters.
    await tx.insert(t.collegeFees).values(d.fees.map((f: any) => ({ collegeId: byCode.get(f.tneaCode)!, programme: f.programme, category: f.category, perYear: f.perSemester * 2, firstPayment: f.firstPayment, academicYear: f.year, note: `₹${f.perSemester.toLocaleString("en-IN")} per semester. ${f.note}. One-time admission charges are in the first payment.`, sourceId: sid(f.source) })));
    for (const [code, s] of [["1", "fee-ceg"], ["2", "fee-act"], ["4", "fee-mit"]]) fact("college", byCode.get(code)!, s, ["fees"]);

    const career = new Map((await tx.insert(t.careers).values(d.careers.map((c: any) => ({ slug: c.slug, title: c.title, field: c.field, summary: c.summary, dayToDay: c.dayToDay, entryRoutes: c.entryRoutes, progression: c.progression, subjects: c.subjects, strengths: c.strengths, prefs: c.prefs, riasec: c.riasec, onetCode: c.soc, onetTitle: c.onetTitle, skills: c.onetSkills, tasks: c.onetTasks, links: c.links }))).returning({ id: t.careers.id, slug: t.careers.slug })).map((r) => [r.slug, r.id]));
    const cc: (typeof t.careerCourses.$inferInsert)[] = [];
    for (const c of d.careers) {
      const id = career.get(c.slug)!;
      fact("career", id, null, ["summary", "day_to_day", "entry_routes", "progression"], "editorial");
      fact("career", id, "onet", ["skills", "tasks", "interests"], "official_source", "United States data; duties can differ in India");
      c.courses.forEach((s: string, i: number) => cc.push({ careerId: id, courseId: course.get(s)!, rank: i }));
    }
    await tx.insert(t.careerCourses).values(cc);

    for (const s of d.scholarships) {
      const [r] = await tx.insert(t.scholarships).values({ slug: s.slug, name: s.name, provider: s.provider, summary: s.summary, benefit: s.benefit, eligibility: s.eligibility, rules: s.rules, documents: s.documents, mode: s.mode, opensOn: s.opensOn, closesOn: s.closesOn, applyUrl: s.applyUrl }).returning({ id: t.scholarships.id });
      fact("scholarship", r.id, s.source, ["benefit", "eligibility"]);
      for (const x of s.extraSources) fact("scholarship", r.id, x, x === "nsp-list" ? ["dates"] : ["eligibility"]);
    }
    for (const e of d.exams) {
      const [r] = await tx.insert(t.exams).values({ slug: e.slug, name: e.name, body: e.body, kind: e.kind, cycle: e.cycle, summary: e.summary, eligibility: e.eligibility, pattern: e.pattern, syllabus: e.syllabus, syllabusUrl: e.syllabusUrl, fee: e.fee, events: e.events, fields: e.fields, note: e.note, officialUrl: e.url }).returning({ id: t.exams.id });
      fact("exam", r.id, e.source, ["dates", ...(e.eligibility ? ["eligibility"] : []), ...(e.pattern ? ["pattern"] : []), ...(e.fee ? ["fee"] : [])], "official_source", e.events.length ? undefined : "No dates published when checked");
      if (e.syllabus) fact("exam", r.id, e.source, ["syllabus"], ["neet-ug"].includes(e.slug) ? "unverified" : "official_source");
    }
    for (const f of chunk(facts, 800)) await tx.insert(t.factSources).values(f);
    return { sources: src.size, colleges: college.size, "college programmes": programmes.length, courses: course.size, careers: career.size, scholarships: d.scholarships.length, exams: d.exams.length };
  });
}
