import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { factSources, sources } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
export const POST = api({ auth: "admin", body: z.object({ action: z.enum(["verify", "outdate"]) }) }, async ({ user, body, params }) => {
  const db = await getDb(), id = Number(params.id) || 0, [s] = await db.select().from(sources).where(eq(sources.id, id)); if (!s) throw new ApiError(404, "That source no longer exists.");
  if (body.action === "verify") await db.update(sources).set({ verifiedBy: user.id, verifiedAt: new Date(), changed: false }).where(eq(sources.id, id));
  const n = body.action === "outdate" ? (await db.update(factSources).set({ status: "outdated", verifiedAt: null, verifiedBy: null }).where(and(eq(factSources.sourceId, id), inArray(factSources.status, ["official_source", "admin_verified"]))).returning({ id: factSources.id })).length : 0;
  await audit(user, `source.${body.action}`, `source:${id}`, { facts: n }); return { facts: n };
});
