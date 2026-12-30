import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ref } from "@/db/ref";
import * as t from "@/db/schema";
import type { AssessmentResult, CareerInput } from "@/lib/assessment";
import { fmtINR } from "@/lib/constants";
import type { Profile } from "./profile";

export async function latestAssessment(userId: number) {
  const [a] = await (await getDb()).select().from(t.assessments).where(eq(t.assessments.userId, userId)).orderBy(desc(t.assessments.id)).limit(1);
  return a ? { id: a.id, createdAt: a.createdAt, result: a.result as unknown as AssessmentResult } : null;
}
/** Careers as the assessment needs them, with the length of the shortest course that leads to each. */
export async function careerInputs(): Promise<CareerInput[]> {
  const db = await getDb(), [list, years] = await Promise.all([db.select().from(t.careers).where(eq(t.careers.published, true)), db.select({ id: t.careerCourses.careerId, y: sql<number | null>`min(${t.courses.durationYears})` }).from(t.careerCourses).innerJoin(t.courses, eq(t.courses.id, t.careerCourses.courseId)).groupBy(t.careerCourses.careerId)]);
  const min = new Map(years.map((r) => [r.id, r.y === null ? null : Number(r.y)]));
  return list.map((c) => ({ ...c, minYears: min.get(c.id) ?? null }));
}
/** Class 12 groups that cannot enter a degree. Kept to the clear cases; the course page has the full rule. */
export const blockedByGroup = (c: { award: string; stream: t.Stream; eligibility: string[] | null }, group: string | null) => !!group && (/^B\.(E|Tech|Arch)\.$/.test(c.award) ? ["pcb", "commerce", "arts"].includes(group) : c.stream === "medical" && (["commerce", "arts"].includes(group) || (group === "pcmc" && !/math/i.test(c.eligibility?.join(" ") ?? ""))));
export type CourseRec = { id: number; slug: string; name: string; award: string; field: string; reasons: string[] };
export async function recommendCourses(p: Profile, result: AssessmentResult | null, limit = 6): Promise<CourseRec[]> {
  const db = await getDb();
  const top = result?.matches.slice(0, 6) ?? [];
  const [all, links] = await Promise.all([db.select().from(t.courses).where(eq(t.courses.published, true)), top.length ? db.select().from(t.careerCourses).where(inArray(t.careerCourses.careerId, top.map((m) => m.careerId))) : []]);
  if (!top.length && !p.preferredCourses.length) return [];
  return all.map((c) => {
    let score = 0; const reasons: string[] = [];
    const via = top.filter((m) => links.some((l) => l.careerId === m.careerId && l.courseId === c.id));
    for (const m of via) score += m.score * (1 - 0.12 * links.find((l) => l.careerId === m.careerId && l.courseId === c.id)!.rank);
    if (via.length) reasons.push(`Leads towards ${via.slice(0, 2).map((m) => m.title.toLowerCase()).join(" and ")} from your assessment.`);
    if (p.preferredCourses.includes(c.slug)) { score += 1.2; reasons.push("You chose it as a preferred course."); }
    const liked = c.helpfulSubjects.filter((s) => p.favouriteSubjects.includes(s));
    if (score && liked.length) { score += 0.15 * liked.length; reasons.push("It builds on subjects you enjoy."); }
    if (blockedByGroup(c, p.stream) && !p.preferredCourses.includes(c.slug)) score = 0;
    return { id: c.id, slug: c.slug, name: c.name, award: c.award, field: c.field, score, reasons };
  }).filter((c) => c.score > 0.3).sort((a, b) => b.score - a.score).slice(0, limit).map(({ score: _, ...c }) => c);
}

export type CollegeRec = { id: number; slug: string; name: string; district: string | null; nirf: t.Nirf | null; tneaCode: string | null; reasons: string[]; budget: "within" | "above" | "unknown" | "not_set" };
/** Fit with the student's own wishes. It says nothing about the chance of getting a seat. */
export async function recommendColleges(p: Profile, courseSlugs: string[], limit = 6): Promise<CollegeRec[]> {
  const want = [...new Set([...p.preferredCourses, ...courseSlugs])].slice(0, 10);
  if (!want.length && !p.preferredDistricts.length) return [];
  const db = await getDb();
  const list = sql.join((want.length ? want : ["-"]).map((s) => sql`${s}`), sql`, `);
  const rows = await db.select({
    id: t.colleges.id, slug: t.colleges.slug, name: t.colleges.name, district: t.colleges.district, nirf: t.colleges.nirf, tneaCode: t.colleges.tneaCode,
    offers: sql<string[] | null>`(select array_agg(distinct c.slug) from ${t.collegeProgrammes} p join ${t.courses} c on c.id = p.course_id where p.college_id = ${ref(t.colleges.id)} and c.slug in (${list}))`,
    minFee: sql<number | null>`(select min(f.per_year)::int from ${t.collegeFees} f where f.college_id = ${ref(t.colleges.id)})`,
  }).from(t.colleges).where(and(eq(t.colleges.published, true), p.preferredDistricts.length ? inArray(t.colleges.district, p.preferredDistricts) : undefined));
  const names = new Map((await db.select({ slug: t.courses.slug, name: t.courses.name }).from(t.courses)).map((c) => [c.slug, c.name]));
  return rows.map((r) => {
    const reasons: string[] = []; let score = 0;
    const offers = want.filter((s) => r.offers?.includes(s));
    if (offers.length) { score += offers.reduce((s, x) => s + (p.preferredCourses.includes(x) ? 2 : 1), 0); reasons.push(`Offers ${offers.slice(0, 2).map((s) => names.get(s)).join(" and ")}${offers.length > 2 ? ` and ${offers.length - 2} more you may like` : ""}.`); }
    if (r.district && p.preferredDistricts.includes(r.district)) { score += 1; reasons.push(`In ${r.district}, one of your preferred places.`); }
    if (r.nirf) { score += 1.5 - Math.min(1.2, parseInt(r.nirf.rank) / 250); reasons.push(`Ranked ${r.nirf.rank} in the NIRF ${r.nirf.year} ${r.nirf.category ?? "Engineering"} list${r.nirf.note ? " (the whole university)" : ""}.`); }
    const budget = p.budgetPerYear === null ? "not_set" as const : r.minFee === null ? "unknown" as const : r.minFee <= p.budgetPerYear ? "within" as const : "above" as const;
    if (budget === "within") { score += 1; reasons.push(`Lowest recorded yearly fee ${fmtINR(r.minFee!)} is within your budget.`); }
    if (budget === "above") score -= 2;
    return { id: r.id, slug: r.slug, name: r.name, district: r.district, nirf: r.nirf, tneaCode: r.tneaCode, reasons, budget, score, ok: !want.length || offers.length > 0 };
  }).filter((r) => r.ok).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit).map(({ score: _s, ok: _o, ...r }) => r);
}
