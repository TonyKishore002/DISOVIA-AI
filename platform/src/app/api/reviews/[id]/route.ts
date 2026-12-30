import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { reviewReports, reviews } from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
import { REPORT_REASONS } from "@/lib/validation";
/** Report a published review. */
export const POST = api({ auth: "user", body: z.object({ reason: z.enum(REPORT_REASONS) }), limit: { name: "report", max: 20, seconds: 86400 } }, async ({ user, body, params }) => {
  const db = await getDb();
  const [r] = await db.select().from(reviews).where(and(eq(reviews.id, Number(params.id) || 0), eq(reviews.status, "approved")));
  if (!r) throw new ApiError(404, "That review was not found.");
  if (r.userId === user.id) throw new ApiError(400, "This is your own review. You can delete it instead.");
  await db.insert(reviewReports).values({ reviewId: r.id, reporterId: user.id, reason: body.reason }).onConflictDoNothing();
});
export const DELETE = api({ auth: "user" }, async ({ user, params }) => { await (await getDb()).delete(reviews).where(and(eq(reviews.id, Number(params.id) || 0), eq(reviews.userId, user.id))); });
