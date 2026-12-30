import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { assessments } from "@/db/schema";
import { api } from "@/lib/server/api";
import { dropReports } from "@/lib/server/guide";
export const DELETE = api({ auth: "user" }, async ({ user, params }) => { await (await getDb()).delete(assessments).where(and(eq(assessments.id, Number(params.id) || 0), eq(assessments.userId, user.id))); await dropReports(user.id, Number(params.id) || 0); });
