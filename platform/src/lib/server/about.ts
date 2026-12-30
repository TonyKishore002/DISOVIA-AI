import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
import { EDUCATION_LEVELS, STREAMS, fmtINR } from "@/lib/constants";
import { when } from "@/lib/live-text";
import { getProfile, getSensitive } from "./profile";
import { latestAssessment } from "./recommend";
export type About = { knows: string[]; missing: string | null; ideas: string[]; updated: string | null; shares: boolean | null };
/** What the assistant is told about this student, in a few words, so the student can see it and correct it. */
export async function aboutStudent(userId: number): Promise<About> {
  const db = await getDb(), [p, s, a, saved] = await Promise.all([getProfile(userId), getSensitive(userId), latestAssessment(userId), db.select({ type: t.savedItems.entityType, id: t.savedItems.entityId }).from(t.savedItems).where(eq(t.savedItems.userId, userId))]);
  const ids = saved.filter((x) => x.type === "course").map((x) => x.id), courses = ids.length ? await db.select({ name: t.courses.name, award: t.courses.award }).from(t.courses).where(inArray(t.courses.id, ids)).limit(3) : [];
  const top = a?.result.matches[0]?.title, course = courses[0] && (courses[0].name.startsWith(courses[0].award) ? courses[0].name : `${courses[0].award} ${courses[0].name}`), place = p.preferredDistricts[0];
  const knows = [p.educationLevel && EDUCATION_LEVELS[p.educationLevel as keyof typeof EDUCATION_LEVELS], p.stream && STREAMS[p.stream as keyof typeof STREAMS], p.marks.length ? `Marks in ${p.marks.length} ${p.marks.length === 1 ? "subject" : "subjects"}` : null, p.interests.length ? `Likes ${p.interests.slice(0, 2).join(" and ").toLowerCase()}` : null,
    top && `Top career match: ${top}`, p.ambition && `Dream: ${p.ambition.slice(0, 60)}`, place && `Prefers ${p.preferredDistricts.slice(0, 2).join(" and ")}`, p.budgetPerYear !== null ? `Budget ${fmtINR(p.budgetPerYear)} a year` : null, saved.length ? `${saved.length} saved ${saved.length === 1 ? "item" : "items"}` : null].filter((x): x is string => !!x);
  const missing = !a ? "assessment" : !p.educationLevel || !p.stream ? "profile" : null;
  const ideas = [top ? `Does ${top} really suit me?` : "What careers could suit me?", course ? `How do I apply for ${course}?` : place ? `Which colleges in ${place} should I look at?` : "Engineering or arts: how do I decide?", "Which scholarships fit me?", "What should I do next?"];
  const at = Math.max(p.updatedAt.getTime(), a?.createdAt.getTime() ?? 0);
  return { knows, missing, ideas, updated: at ? when(new Date(at)) : null, shares: s.stored ? s.shareWithAi : null };
}
/** Saved items and open steps, in words for the assistant. */
export async function plansText(userId: number): Promise<string> {
  const db = await getDb(), [saved, tasks] = await Promise.all([db.select().from(t.savedItems).where(eq(t.savedItems.userId, userId)), db.select({ title: t.tasks.title, due: t.tasks.dueOn }).from(t.tasks).where(and(eq(t.tasks.userId, userId), isNull(t.tasks.doneAt))).limit(15)]);
  const out: string[] = [];
  for (const [type, T, name] of [["career", t.careers, t.careers.title], ["course", t.courses, t.courses.name], ["college", t.colleges, t.colleges.name], ["scholarship", t.scholarships, t.scholarships.name], ["exam", t.exams, t.exams.name]] as const) {
    const ids = saved.filter((x) => x.entityType === type).map((x) => x.entityId).slice(-10); if (!ids.length) continue;
    const r = await db.select({ slug: T.slug, name }).from(T).where(and(inArray(T.id, ids), eq(T.published, true)));
    out.push(...r.map((x) => `- Saved ${type}: ${x.name} [page /${type}s/${x.slug}]`));
  }
  for (const x of tasks) out.push(`- Step still to do: ${x.title}${x.due ? ` (by ${x.due})` : ""}`);
  return out.length ? ["<saved_and_planned>", ...out, "</saved_and_planned>"].join("\n") : "The student has not saved anything yet.";
}
