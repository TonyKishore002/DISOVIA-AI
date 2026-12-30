import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import * as t from "@/db/schema";
import { isStream, type StageKey } from "@/lib/paths";

export type FactRow = { field: string; status: t.FactStatus; retrievedAt: string | null; verifiedAt: Date | null; note: string | null; title: string | null; publisher: string | null; url: string | null };
export async function getFacts(type: t.EntityType, id: number): Promise<FactRow[]> {
  return (await getDb()).select({ field: t.factSources.field, status: t.factSources.status, retrievedAt: t.factSources.retrievedAt, verifiedAt: t.factSources.verifiedAt, note: t.factSources.note, title: t.sources.title, publisher: t.sources.publisher, url: t.sources.url })
    .from(t.factSources).leftJoin(t.sources, eq(t.sources.id, t.factSources.sourceId)).where(and(eq(t.factSources.entityType, type), eq(t.factSources.entityId, id))).orderBy(asc(t.factSources.id));
}
export async function savedIds(userId: number | undefined, type: t.EntityType) {
  if (!userId) return new Set<number>();
  return new Set((await (await getDb()).select({ id: t.savedItems.entityId }).from(t.savedItems).where(and(eq(t.savedItems.userId, userId), eq(t.savedItems.entityType, type)))).map((r) => r.id));
}
const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff]+/g, " ").trim();
/** Every word must appear; words are bound parameters, and % and _ are already stripped by norm(). */
export const words = (col: SQL, q: string) => and(...norm(q).split(" ").filter(Boolean).slice(0, 8).map((w) => sql`${col} like ${"%" + w + "%"}`));

export type CollegeFilter = { stream?: string; q?: string; district?: string; course?: string; type?: string; page?: number; size?: number; sort?: string };
export const COLLEGE_TYPES = { government: "Government and university", aided: "Government-aided", private: "Private, self-financing", deemed: "Deemed university" } as const;
const typeCond: Record<string, SQL> = {
  government: sql`(${t.colleges.institutionType} ilike 'government' or ${t.colleges.institutionType} ilike 'state government%' or ${t.colleges.institutionType} ilike 'central%' or ${t.colleges.institutionType} ilike 'anna univ%' or ${t.colleges.institutionType} ilike 'deemed university (gov%')`,
  aided: sql`${t.colleges.institutionType} ilike 'government-aided'`, private: sql`${t.colleges.institutionType} ilike 'private%'`, deemed: sql`${t.colleges.institutionType} ilike 'deemed%'`,
};
const rankOrder = sql`case when ${t.colleges.nirf} is null then 9999 else substring(${t.colleges.nirf}->>'rank' from '^[0-9]+')::int end`;
export async function listColleges(f: CollegeFilter) {
  const db = await getDb(), size = f.size ?? 18, page = Math.max(1, f.page ?? 1);
  const where = and(eq(t.colleges.published, true), f.q ? words(sql`${t.colleges.searchText}`, f.q) : undefined, f.district ? eq(t.colleges.district, f.district) : undefined, f.type && typeCond[f.type] ? typeCond[f.type] : undefined, isStream(f.stream) ? sql`${t.colleges.streams} @> ${JSON.stringify([f.stream])}::jsonb` : undefined,
    f.course ? sql`exists (select 1 from ${t.collegeProgrammes} p join ${t.courses} c on c.id = p.course_id where p.college_id = ${ref(t.colleges.id)} and c.slug = ${f.course})` : undefined);
  const [[{ n }], rows] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(t.colleges).where(where),
    db.select({ id: t.colleges.id, slug: t.colleges.slug, name: t.colleges.name, district: t.colleges.district, institutionType: t.colleges.institutionType, tneaCode: t.colleges.tneaCode, autonomous: t.colleges.autonomous, nirf: t.colleges.nirf, streams: t.colleges.streams,
      programmes: sql<number>`(select count(*)::int from ${t.collegeProgrammes} p where p.college_id = ${ref(t.colleges.id)})`, fees: sql<number>`(select count(*)::int from ${t.collegeFees} p where p.college_id = ${ref(t.colleges.id)})` })
      .from(t.colleges).where(where).orderBy(...(f.sort === "rank" ? [asc(rankOrder), asc(t.colleges.name)] : [asc(t.colleges.name)])).limit(size).offset((page - 1) * size)]);
  return { rows, total: n, page, pages: Math.max(1, Math.ceil(n / size)) };
}
export type CollegeCard = Awaited<ReturnType<typeof listColleges>>["rows"][number];

export async function getCollege(slug: string) {
  const db = await getDb();
  const [college] = await db.select().from(t.colleges).where(and(eq(t.colleges.slug, slug), eq(t.colleges.published, true)));
  if (!college) return null;
  const [programmes, fees, cutoffs, reviews, facts] = await Promise.all([
    db.select({ id: t.collegeProgrammes.id, name: t.collegeProgrammes.name, intake: t.collegeProgrammes.intake, mode: t.collegeProgrammes.mode, shift: t.collegeProgrammes.shift, year: t.collegeProgrammes.academicYear, course: t.courses.slug, award: t.courses.award, url: t.sources.url })
      .from(t.collegeProgrammes).leftJoin(t.courses, eq(t.courses.id, t.collegeProgrammes.courseId)).leftJoin(t.sources, eq(t.sources.id, t.collegeProgrammes.sourceId)).where(eq(t.collegeProgrammes.collegeId, college.id)).orderBy(asc(t.collegeProgrammes.name)),
    db.select({ f: t.collegeFees, url: t.sources.url, title: t.sources.title }).from(t.collegeFees).leftJoin(t.sources, eq(t.sources.id, t.collegeFees.sourceId)).where(eq(t.collegeFees.collegeId, college.id)).orderBy(asc(t.collegeFees.id)),
    db.select({ c: t.cutoffs, url: t.sources.url, title: t.sources.title }).from(t.cutoffs).leftJoin(t.sources, eq(t.sources.id, t.cutoffs.sourceId)).where(eq(t.cutoffs.collegeId, college.id)).orderBy(desc(t.cutoffs.year), asc(t.cutoffs.branch), asc(t.cutoffs.community)),
    db.select({ id: t.reviews.id, rating: t.reviews.rating, title: t.reviews.title, body: t.reviews.body, relation: t.reviews.relation, createdAt: t.reviews.createdAt, userId: t.reviews.userId }).from(t.reviews).where(and(eq(t.reviews.collegeId, college.id), eq(t.reviews.status, "approved"))).orderBy(desc(t.reviews.createdAt)).limit(50),
    getFacts("college", college.id),
  ]);
  return { college, programmes, fees, cutoffs, reviews, facts };
}

const courseText = sql`lower(${t.courses.name} || ' ' || coalesce(${t.courses.officialName}, '') || ' ' || ${t.courses.award} || ' ' || ${t.courses.field} || ' ' || ${t.courses.description} || ' ' || ${t.courses.curriculum}::text)`;
export async function listCourses(f: { q?: string; field?: string; award?: string; stream?: string } = {}) {
  return (await getDb()).select({ id: t.courses.id, slug: t.courses.slug, name: t.courses.name, award: t.courses.award, field: t.courses.field, stream: t.courses.stream, description: t.courses.description, eligibility: t.courses.eligibility, durationYears: t.courses.durationYears, helpfulSubjects: t.courses.helpfulSubjects, semesters: sql<number>`jsonb_array_length(${t.courses.curriculum})`, colleges: sql<number>`(select count(distinct p.college_id)::int from ${t.collegeProgrammes} p where p.course_id = ${ref(t.courses.id)})` })
    .from(t.courses).where(and(eq(t.courses.published, true), f.q ? words(courseText, f.q) : undefined, f.field ? eq(t.courses.field, f.field) : undefined, f.award ? eq(t.courses.award, f.award) : undefined, isStream(f.stream) ? eq(t.courses.stream, f.stream) : undefined)).orderBy(asc(t.courses.field), asc(t.courses.name));
}
export async function getCourse(slug: string) {
  const db = await getDb();
  const [course] = await db.select().from(t.courses).where(and(eq(t.courses.slug, slug), eq(t.courses.published, true)));
  if (!course) return null;
  const [careers, facts, [{ n }]] = await Promise.all([
    db.select({ id: t.careers.id, slug: t.careers.slug, title: t.careers.title, summary: t.careers.summary }).from(t.careerCourses).innerJoin(t.careers, eq(t.careers.id, t.careerCourses.careerId)).where(and(eq(t.careerCourses.courseId, course.id), eq(t.careers.published, true))).orderBy(asc(t.careerCourses.rank)).limit(6),
    getFacts("course", course.id), db.select({ n: sql<number>`count(distinct ${t.collegeProgrammes.collegeId})::int` }).from(t.collegeProgrammes).where(eq(t.collegeProgrammes.courseId, course.id))]);
  return { course, careers, facts, collegeCount: n };
}
const careerText = sql`lower(${t.careers.title} || ' ' || ${t.careers.field} || ' ' || ${t.careers.summary} || ' ' || ${t.careers.dayToDay} || ' ' || ${t.careers.skills}::text)`;
export async function listCareers(f: { q?: string; field?: string } = {}) {
  return (await getDb()).select({ id: t.careers.id, slug: t.careers.slug, title: t.careers.title, field: t.careers.field, summary: t.careers.summary, subjects: t.careers.subjects }).from(t.careers)
    .where(and(eq(t.careers.published, true), f.q ? words(careerText, f.q) : undefined, f.field ? eq(t.careers.field, f.field) : undefined)).orderBy(asc(t.careers.field), asc(t.careers.title));
}
export async function getCareer(slug: string) {
  const db = await getDb();
  const [career] = await db.select().from(t.careers).where(and(eq(t.careers.slug, slug), eq(t.careers.published, true)));
  if (!career) return null;
  const [courses, facts] = await Promise.all([db.select({ id: t.courses.id, slug: t.courses.slug, name: t.courses.name, award: t.courses.award, durationYears: t.courses.durationYears }).from(t.careerCourses).innerJoin(t.courses, eq(t.courses.id, t.careerCourses.courseId)).where(and(eq(t.careerCourses.careerId, career.id), eq(t.courses.published, true))).orderBy(asc(t.careerCourses.rank)), getFacts("career", career.id)]);
  return { career, courses, facts };
}
export const fieldsOf = async (table: "careers" | "courses") => { const c = t[table]; return (await (await getDb()).selectDistinct({ f: c.field }).from(c).where(eq(c.published, true)).orderBy(asc(c.field))).map((r) => r.f); };

const schText = sql`lower(${t.scholarships.name} || ' ' || ${t.scholarships.provider} || ' ' || ${t.scholarships.summary} || ' ' || ${t.scholarships.eligibility}::text)`;
export const listScholarships = async (q?: string) => (await getDb()).select().from(t.scholarships).where(and(eq(t.scholarships.published, true), q ? words(schText, q) : undefined)).orderBy(sql`${t.scholarships.closesOn} nulls last`, asc(t.scholarships.name));
export async function getScholarship(slug: string) { const [s] = await (await getDb()).select().from(t.scholarships).where(and(eq(t.scholarships.slug, slug), eq(t.scholarships.published, true))); return s ? { s, facts: await getFacts("scholarship", s.id) } : null; }
const examText = sql`lower(${t.exams.name} || ' ' || ${t.exams.body} || ' ' || ${t.exams.summary} || ' ' || ${t.exams.fields}::text)`;
export type Exam = typeof t.exams.$inferSelect;
export const listExams = async (q?: string) => (await getDb()).select().from(t.exams).where(and(eq(t.exams.published, true), q ? words(examText, q) : undefined)).orderBy(asc(t.exams.id));
export async function getExam(slug: string) { const [e] = await (await getDb()).select().from(t.exams).where(and(eq(t.exams.slug, slug), eq(t.exams.published, true))); return e ? { e, facts: await getFacts("exam", e.id) } : null; }

export async function streamOverview(stream: t.Stream) {
  const db = await getDb(), rows = await listCourses({ stream }), fields = [...new Set(rows.map((r) => r.field))];
  const [careers, counts] = await Promise.all([
    db.selectDistinct({ slug: t.careers.slug, title: t.careers.title, summary: t.careers.summary }).from(t.careerCourses).innerJoin(t.careers, eq(t.careers.id, t.careerCourses.careerId)).innerJoin(t.courses, eq(t.courses.id, t.careerCourses.courseId)).where(and(eq(t.courses.stream, stream), eq(t.careers.published, true), sql`${t.careerCourses.rank} < 3`)).orderBy(asc(t.careers.title)),
    Promise.all((Object.keys(COLLEGE_TYPES) as (keyof typeof COLLEGE_TYPES)[]).map(async (key) => ({ key, name: COLLEGE_TYPES[key], n: (await listColleges({ stream, type: key, size: 1 })).total })))]);
  const { total } = await listColleges({ stream, size: 1 });
  return { groups: fields.map((field) => ({ field, rows: rows.filter((r) => r.field === field) })), careers, types: counts, colleges: total };
}
/** Which of the five steps a student has reached, from what they have done and saved. */
export async function journeyDone(userId: number): Promise<{ done: StageKey[]; latest: number | null }> {
  const db = await getDb();
  const [[a], saved] = await Promise.all([db.select({ id: t.assessments.id }).from(t.assessments).where(eq(t.assessments.userId, userId)).orderBy(desc(t.assessments.id)).limit(1), db.selectDistinct({ type: t.savedItems.entityType }).from(t.savedItems).where(eq(t.savedItems.userId, userId))]);
  const has = (x: string) => saved.some((s) => s.type === x), done: StageKey[] = [];
  if (a) done.push("self"); if (has("career")) done.push("careers"); if (has("course")) done.push("courses"); if (has("college")) done.push("colleges"); if (has("exam") || has("scholarship")) done.push("plan");
  if (!done.includes("plan")) { const [s] = await db.select({ id: t.tasks.id }).from(t.tasks).where(and(eq(t.tasks.userId, userId), sql`${t.tasks.href} like '/exams/%'`)).limit(1); if (s) done.push("plan"); }
  return { done, latest: a?.id ?? null };
}
export const awards = async () => (await (await getDb()).selectDistinct({ a: t.courses.award }).from(t.courses).where(eq(t.courses.published, true)).orderBy(asc(t.courses.award))).map((r) => r.a);

export async function landingStats() {
  const db = await getDb();
  const one = async (q: SQL) => { const r = await db.execute<{ n: number }>(q) as unknown as { rows?: { n: number }[] } & { n: number }[]; return Number((r.rows ?? r)[0].n); };
  const [colleges, programmes, courses, quotes] = await Promise.all([
    one(sql`select count(*)::int n from ${t.colleges} where published`), one(sql`select count(*)::int n from ${t.collegeProgrammes}`), one(sql`select count(*)::int n from ${t.courses} where published`),
    db.select({ id: t.reviews.id, title: t.reviews.title, body: t.reviews.body, relation: t.reviews.relation, college: t.colleges.name, slug: t.colleges.slug }).from(t.reviews).innerJoin(t.colleges, eq(t.colleges.id, t.reviews.collegeId)).where(and(eq(t.reviews.status, "approved"), sql`${t.reviews.rating} is not null`)).orderBy(desc(t.reviews.moderatedAt)).limit(8)]);
  return { colleges, programmes, courses, quotes };
}
