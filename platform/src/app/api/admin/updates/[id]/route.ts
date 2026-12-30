import { z } from "zod";
import { getDb } from "@/db/client";
import { api, audit } from "@/lib/server/api";
import { decide } from "@/lib/server/live-admin";
export const PATCH = api({ auth: "admin", body: z.object({ decision: z.enum(["apply", "dismiss", "undo"]) }) }, async ({ user, body, params }) => {
  const id = Number(params.id) || 0, u = await decide(await getDb(), user.id, id, body.decision);
  await audit(user, `update.${body.decision}`, u.entityType ? `${u.entityType}:${u.entityId}` : `source:${u.sourceId}`, { update: id, before: u.before, after: u.after });
});
