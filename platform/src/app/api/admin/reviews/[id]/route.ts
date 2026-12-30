import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { reviewReports, reviews } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
export const PATCH = api({ auth: "admin", body: z.object({ action: z.enum(["approve", "reject", "dismiss"]), note: z.string().trim().max(400).optional() }) }, async ({ user, body, params }) => {
  const db = await getDb(), id = Number(params.id) || 0, [r] = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.id, id)); if (!r) throw new ApiError(404, "That review no longer exists.");
  if (body.action === "reject" && !body.note) throw new ApiError(400, "Tell the student why, so they can fix it.", { note: "Add a reason" });
  await db.transaction(async (tx) => {
    if (body.action !== "dismiss") await tx.update(reviews).set({ status: body.action === "approve" ? "approved" : "rejected", moderationNote: body.action === "reject" ? body.note : null, moderatedBy: user.id, moderatedAt: new Date() }).where(eq(reviews.id, id));
    await tx.update(reviewReports).set({ resolvedAt: new Date() }).where(and(eq(reviewReports.reviewId, id), isNull(reviewReports.resolvedAt)));
  });
  await audit(user, `review.${body.action}`, `review:${id}`, body.note ? { note: body.note } : undefined);
});
