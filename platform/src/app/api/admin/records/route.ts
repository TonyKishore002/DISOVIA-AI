import { z } from "zod";
import { api } from "@/lib/server/api";
import { saveRecord } from "@/lib/server/records";
import { entityType } from "@/lib/validation";
export const POST = api({ auth: "admin", maxBytes: 300_000, body: z.object({ type: entityType, id: z.number().int().positive().nullable(), values: z.record(z.string().max(40), z.string().max(60_000)), published: z.boolean(), sourceId: z.number().int().positive().nullable(), note: z.string().trim().max(400).optional() }) }, async ({ user, body }) => saveRecord(user, body.type, body.id, body));
