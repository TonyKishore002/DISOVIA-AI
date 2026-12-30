import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { assessments, conversations } from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
export const POST = api({ auth: "user", body: z.object({ assessmentId: z.number().int().positive().optional() }), limit: { name: "conv", max: 40, seconds: 3600 } }, async ({ user, body }) => {
  const db = await getDb();
  if (body.assessmentId) { const [a] = await db.select({ id: assessments.id }).from(assessments).where(and(eq(assessments.id, body.assessmentId), eq(assessments.userId, user.id))); if (!a) throw new ApiError(404, "That result no longer exists."); }
  const [{ n }] = await db.select({ n: count() }).from(conversations).where(eq(conversations.userId, user.id));
  if (n >= 200) throw new ApiError(400, "Please delete some old chats first.");
  const [c] = await db.insert(conversations).values({ userId: user.id, assessmentId: body.assessmentId ?? null, title: body.assessmentId ? "About my assessment" : "New chat" }).returning({ id: conversations.id });
  return { id: c.id };
});
