import { z } from "zod";
import { getDb } from "@/db/client";
import { corrections } from "@/db/schema";
import { api } from "@/lib/server/api";
import { entityType, httpsUrl } from "@/lib/validation";
export const POST = api({ auth: "user", body: z.object({ entityType, entityId: z.number().int().positive(), message: z.string().trim().min(10, "Tell us what is wrong and what it should be").max(1500), evidenceUrl: z.preprocess((v) => v || undefined, httpsUrl.optional()) }), limit: { name: "correction", max: 20, seconds: 86400 } }, async ({ user, body }) => { await (await getDb()).insert(corrections).values({ ...body, userId: user.id }); });
