import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
import { ADMIN_FIELDS, formatField, parseField } from "@/lib/admin-fields";
import { todayIST } from "@/lib/constants";
import { ApiError, audit } from "./api";
import type { User } from "./session";

export const TABLES = { college: t.colleges, course: t.courses, career: t.careers, scholarship: t.scholarships, exam: t.exams };
export const TITLE = { college: "name", course: "name", career: "title", scholarship: "name", exam: "name" } as const;
/** The typed table differs for each kind, but the shared columns (id, slug, published, updatedAt) are the same. */
const T = (type: t.EntityType) => TABLES[type] as typeof t.colleges;

export async function readRecord(type: t.EntityType, id: number) {
  const db = await getDb(), [row] = await db.select().from(T(type)).where(eq(T(type).id, id));
  if (!row) return null;
  const r = row as Record<string, unknown>;
  if (type === "career") r.courses = (await db.select({ s: t.courses.slug }).from(t.careerCourses).innerJoin(t.courses, eq(t.courses.id, t.careerCourses.courseId)).where(eq(t.careerCourses.careerId, id)).orderBy(asc(t.careerCourses.rank))).map((x) => x.s);
  return r;
}
export const recordStrings = (type: t.EntityType, r: Record<string, unknown> | null) => Object.fromEntries(ADMIN_FIELDS[type].map((f) => [f.key, r ? formatField(f, r[f.key]) : ""]));
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

/** Saves only what changed. A changed official fact must name its source, and is then marked as checked by this administrator. */
export async function saveRecord(user: User, type: t.EntityType, id: number | null, input: { values: Record<string, string>; published: boolean; sourceId: number | null; note?: string }) {
  const db = await getDb(), before = id ? await readRecord(type, id) : null;
  if (id && !before) throw new ApiError(404, "That record no longer exists.");
  const old = recordStrings(type, before), errors: Record<string, string> = {}, set: Record<string, unknown> = {}, facts = new Map<string, { editorial: boolean; empty: boolean }>();
  for (const f of ADMIN_FIELDS[type]) {
    const raw = input.values[f.key] ?? old[f.key];
    // Compare in the stored format, so opening and saving a form without edits changes nothing.
    if (before && raw.replace(/\r\n/g, "\n").trim() === old[f.key].trim()) continue;
    try { set[f.key] = parseField(f, raw.replace(/\r\n/g, "\n")); } catch (e) { errors[f.key] = (e as Error).message; continue; }
    const empty = set[f.key] === null || (Array.isArray(set[f.key]) && !(set[f.key] as unknown[]).length);
    if (f.fact && !(empty && !before)) { const o = facts.get(f.fact); facts.set(f.fact, { editorial: !!f.editorial, empty: empty && (o?.empty ?? true) }); }
  }
  if (type === "scholarship") { const m = { ...before, ...set } as { mode?: string; opensOn?: string | null; closesOn?: string | null }; if (m.mode === "window" && !m.closesOn) errors.closesOn = "A scholarship with dates needs its last date"; if (m.opensOn && m.closesOn && m.opensOn > m.closesOn) errors.closesOn = "The last date is before the opening date"; }
  const need = [...facts].some(([, f]) => !f.editorial && !f.empty);
  if (need && !input.sourceId) errors.sourceId = "Choose the official source you checked these facts against";
  if (input.sourceId) { const [s] = await db.select({ id: t.sources.id }).from(t.sources).where(eq(t.sources.id, input.sourceId)); if (!s) errors.sourceId = "That source no longer exists"; }
  const links = type === "career" && "courses" in set ? set.courses as string[] : null; delete set.courses;
  let linkIds: number[] = [];
  if (links) { const all = new Map((await db.select({ id: t.courses.id, slug: t.courses.slug }).from(t.courses)).map((c) => [c.slug, c.id])); const bad = links.find((l) => !all.has(l)); if (bad) errors.courses = `There is no course page called “${bad}”`; else linkIds = [...new Set(links.map((l) => all.get(l)!))]; }
  if (Object.keys(errors).length) throw new ApiError(400, "Please check the highlighted fields.", errors);
  const changed = [...Object.keys(set), ...(links ? ["courses"] : [])];
  if (before && !changed.length && before.published === input.published) return { id: id!, changed };

  if (type === "college") { const m = { ...before, ...set } as Record<string, string | null>; set.searchText = [m.name, m.officialName, m.district, m.tneaCode, m.tneaCode ? null : m.address].filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, " "); }
  const outId = await db.transaction(async (tx) => {
    let rid = id;
    if (rid) await tx.update(T(type)).set({ ...set, published: input.published, updatedAt: new Date() }).where(eq(T(type).id, rid));
    else {
      const base = slugify(`${type === "course" ? `${set.award} ` : ""}${set[TITLE[type]]}`) || type; let slug = base;
      for (let n = 2; (await tx.select({ id: T(type).id }).from(T(type)).where(eq(T(type).slug, slug))).length; n++) slug = `${base}-${n}`;
      [{ id: rid }] = await tx.insert(T(type)).values({ ...set, slug, published: input.published } as never).returning({ id: T(type).id });
    }
    if (links) { await tx.delete(t.careerCourses).where(eq(t.careerCourses.careerId, rid)); if (linkIds.length) await tx.insert(t.careerCourses).values(linkIds.map((courseId, rank) => ({ careerId: rid!, courseId, rank }))); }
    for (const [field, f] of facts) {
      await tx.delete(t.factSources).where(and(eq(t.factSources.entityType, type), eq(t.factSources.entityId, rid), eq(t.factSources.field, field)));
      if (!f.empty) await tx.insert(t.factSources).values(f.editorial ? { entityType: type, entityId: rid, field, sourceId: null, status: "editorial", note: input.note || null } : { entityType: type, entityId: rid, field, sourceId: input.sourceId, status: "admin_verified", retrievedAt: todayIST(), verifiedBy: user.id, verifiedAt: new Date(), note: input.note || null });
    }
    return rid;
  });
  await audit(user, id ? "record.update" : "record.create", `${type}:${outId}`, { fields: changed, published: input.published, sourceId: input.sourceId });
  return { id: outId, changed };
}
