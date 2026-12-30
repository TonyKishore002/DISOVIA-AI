import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
import { entityType } from "@/lib/validation";
const TABLE = { college: t.colleges, course: t.courses, career: t.careers, scholarship: t.scholarships, exam: t.exams };
export const POST = api({ auth: "user", body: z.object({ type: entityType, id: z.number().int().positive(), saved: z.boolean() }) }, async ({ user, body }) => {
  const db = await getDb();
  if (!body.saved) { await db.delete(t.savedItems).where(and(eq(t.savedItems.userId, user.id), eq(t.savedItems.entityType, body.type), eq(t.savedItems.entityId, body.id))); return; }
  const table = TABLE[body.type];
  const [row] = await db.select({ id: table.id }).from(table).where(eq(table.id, body.id));
  if (!row) throw new ApiError(404, "That item no longer exists.");
  await db.insert(t.savedItems).values({ userId: user.id, entityType: body.type, entityId: body.id }).onConflictDoNothing();
});
