import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { collegeProgrammes } from "@/db/schema";
import { api, audit } from "@/lib/server/api";
export const DELETE = api({ auth: "admin" }, async ({ user, params }) => { const [p] = await (await getDb()).delete(collegeProgrammes).where(and(eq(collegeProgrammes.id, Number(params.pid) || 0), eq(collegeProgrammes.collegeId, Number(params.id) || 0))).returning(); if (p) await audit(user, "programme.delete", `college:${p.collegeId}`, { name: p.name }); });
