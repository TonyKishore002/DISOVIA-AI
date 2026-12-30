import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { factSources } from "@/db/schema";
import { todayIST } from "@/lib/constants";
import { api, ApiError, audit } from "@/lib/server/api";
export const PATCH = api({ auth: "admin", body: z.object({ status: z.enum(["admin_verified", "unverified", "outdated"]) }) }, async ({ user, body, params }) => {
  const db = await getDb(), id = Number(params.id) || 0, [f] = await db.select().from(factSources).where(eq(factSources.id, id));
  if (!f) throw new ApiError(404, "That fact no longer exists.");
  if (body.status === "admin_verified" && !f.sourceId) throw new ApiError(400, "This fact has no source, so it cannot be marked as checked.");
  const ok = body.status === "admin_verified";
  await db.update(factSources).set({ status: body.status, verifiedBy: ok ? user.id : null, verifiedAt: ok ? new Date() : null, ...(ok ? { retrievedAt: todayIST() } : {}) }).where(eq(factSources.id, id));
  await audit(user, `fact.${body.status}`, `${f.entityType}:${f.entityId}`, { field: f.field });
});
