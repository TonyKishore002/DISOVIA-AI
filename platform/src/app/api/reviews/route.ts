import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { colleges, reviews } from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
import { reviewBody } from "@/lib/validation";
export const POST = api({ auth: "user", body: reviewBody, limit: { name: "review", max: 10, seconds: 86400 } }, async ({ user, body }) => {
  const db = await getDb();
  if (user.role === "admin") throw new ApiError(403, "Administrators cannot write reviews.");
  const [c] = await db.select({ id: colleges.id }).from(colleges).where(eq(colleges.id, body.collegeId));
  if (!c) throw new ApiError(404, "That college was not found.");
  const v = { relation: body.relation, rating: body.rating, title: body.title, body: body.body, status: "pending" as const, moderatedAt: null, moderatedBy: null, moderationNote: null, createdAt: new Date() };
  await db.insert(reviews).values({ userId: user.id, collegeId: body.collegeId, ...v }).onConflictDoUpdate({ target: [reviews.userId, reviews.collegeId], set: v });
});
