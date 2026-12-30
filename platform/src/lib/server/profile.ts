import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { sensitiveProfiles, studentProfiles } from "@/db/schema";
import type { Sensitive } from "@/lib/eligibility";
import { decryptJson } from "./crypto";

export type Profile = typeof studentProfiles.$inferSelect;
export const EMPTY: Omit<Profile, "userId" | "updatedAt"> = { educationLevel: null, board: null, stream: null, passingYear: null, overallPercent: null, marks: [], favouriteSubjects: [], interests: [], ambition: null, preferredCourses: [], preferredDistricts: [], budgetPerYear: null };

export async function getProfile(userId: number) {
  const [p] = await (await getDb()).select().from(studentProfiles).where(eq(studentProfiles.userId, userId));
  return p ?? { ...EMPTY, userId, updatedAt: new Date(0) };
}
export const aad = (userId: number) => `sensitive:${userId}`;
export async function getSensitive(userId: number): Promise<{ data: Sensitive; shareWithAi: boolean; stored: boolean }> {
  const [s] = await (await getDb()).select().from(sensitiveProfiles).where(eq(sensitiveProfiles.userId, userId));
  return s ? { data: decryptJson<Sensitive>(s.payload, aad(userId)), shareWithAi: s.shareWithAi, stored: true } : { data: {}, shareWithAi: false, stored: false };
}
const FIELDS: [keyof typeof EMPTY, string][] = [["educationLevel", "education level"], ["stream", "Class 12 stream"], ["marks", "subject marks"], ["favouriteSubjects", "favourite subjects"], ["interests", "interests"], ["preferredCourses", "preferred courses"], ["preferredDistricts", "preferred places"], ["budgetPerYear", "yearly budget"]];
export function completeness(p: Profile) {
  const missing = FIELDS.filter(([k]) => { const v = p[k]; return v === null || (Array.isArray(v) && !v.length); }).map(([, l]) => l);
  return { percent: Math.round(((FIELDS.length - missing.length) / FIELDS.length) * 100), missing };
}
