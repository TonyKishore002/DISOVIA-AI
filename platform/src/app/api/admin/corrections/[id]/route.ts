import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { corrections } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
export const PATCH = api({ auth: "admin", body: z.object({ status: z.enum(["accepted", "rejected", "open"]) }) }, async ({ user, body, params }) => {
  const id = Number(params.id) || 0, [r] = await (await getDb()).update(corrections).set({ status: body.status }).where(eq(corrections.id, id)).returning({ id: corrections.id }); if (!r) throw new ApiError(404, "That report no longer exists.");
  await audit(user, `correction.${body.status}`, `correction:${id}`);
});
