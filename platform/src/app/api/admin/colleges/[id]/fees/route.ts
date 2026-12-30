import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { collegeFees, colleges, sources } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
import { refreshFact } from "@/lib/server/college-data";
export const POST = api({ auth: "admin", body: z.object({ programme: z.string().trim().min(2, "Enter the programme").max(160), category: z.string().trim().min(2, "Enter who pays this, such as “Government quota”").max(120), perYear: z.coerce.number("Enter a number").int().min(1, "Enter the yearly amount").max(10_000_000), firstPayment: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number("Enter a number").int().min(0).max(10_000_000).optional()), academicYear: z.string().regex(/^\d{4}-\d{2}$/, "Use a year like 2026-27"), note: z.string().trim().max(300).optional(), sourceId: z.coerce.number("Choose a source").int().positive("Choose a source") }) }, async ({ user, body, params }) => {
  const db = await getDb(), id = Number(params.id) || 0;
  const [[c], [s]] = await Promise.all([db.select({ id: colleges.id }).from(colleges).where(eq(colleges.id, id)), db.select({ id: sources.id }).from(sources).where(eq(sources.id, body.sourceId))]);
  if (!c) throw new ApiError(404, "That college no longer exists."); if (!s) throw new ApiError(400, "Choose a source.", { sourceId: "Choose a source" });
  await db.insert(collegeFees).values({ collegeId: id, ...body, note: body.note || null, status: "admin_verified" }); await refreshFact(id, "fees", body.sourceId, user.id);
  await audit(user, "fee.create", `college:${id}`, { programme: body.programme, perYear: body.perYear });
});
