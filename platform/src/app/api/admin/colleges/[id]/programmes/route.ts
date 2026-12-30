import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { collegeProgrammes, colleges, courses, sources } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
import { refreshFact, syncAicte } from "@/lib/server/college-data";
/** PUT refreshes the list from AICTE. POST adds one programme by hand, for colleges AICTE does not cover. */
export const PUT = api({ auth: "admin", limit: { name: "sync", max: 60, seconds: 3600 } }, async ({ user, params }) => syncAicte(user, Number(params.id) || 0));
export const POST = api({ auth: "admin", body: z.object({ name: z.string().trim().min(2, "Enter the programme").max(160), course: z.string().max(90).optional(), intake: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number("Enter a number").int().min(0).max(5000).optional()), academicYear: z.string().regex(/^\d{4}-\d{2}$/, "Use a year like 2026-27"), sourceId: z.coerce.number("Choose a source").int().positive("Choose a source") }) }, async ({ user, body, params }) => {
  const db = await getDb(), id = Number(params.id) || 0;
  const [[c], [s], [k]] = await Promise.all([db.select({ id: colleges.id }).from(colleges).where(eq(colleges.id, id)), db.select({ id: sources.id, slug: sources.slug }).from(sources).where(eq(sources.id, body.sourceId)), body.course ? db.select({ id: courses.id }).from(courses).where(eq(courses.slug, body.course)) : [undefined]]);
  if (!c) throw new ApiError(404, "That college no longer exists."); if (!s) throw new ApiError(400, "Choose a source.", { sourceId: "Choose a source" });
  if (s.slug === "aicte-dashboard") throw new ApiError(400, "Use “Update from AICTE” for that source.", { sourceId: "Use the update button instead" });
  await db.insert(collegeProgrammes).values({ collegeId: id, courseId: k?.id ?? null, name: body.name, intake: body.intake ?? null, academicYear: body.academicYear, sourceId: s.id }); await refreshFact(id, "programmes", s.id, user.id);
  await audit(user, "programme.create", `college:${id}`, { name: body.name });
});
