import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { collegeFees, factSources } from "@/db/schema";
import { api, audit } from "@/lib/server/api";
export const DELETE = api({ auth: "admin" }, async ({ user, params }) => {
  const db = await getDb(), id = Number(params.id) || 0, [f] = await db.delete(collegeFees).where(and(eq(collegeFees.id, Number(params.feeId) || 0), eq(collegeFees.collegeId, id))).returning(); if (!f) return;
  const left = await db.select({ id: collegeFees.id }).from(collegeFees).where(eq(collegeFees.collegeId, id)).limit(1);
  if (!left.length) await db.delete(factSources).where(and(eq(factSources.entityType, "college"), eq(factSources.entityId, id), eq(factSources.field, "fees")));
  await audit(user, "fee.delete", `college:${id}`, { programme: f.programme, perYear: f.perYear });
});
