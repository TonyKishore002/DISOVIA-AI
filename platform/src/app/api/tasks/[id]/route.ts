import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { tasks } from "@/db/schema";
import { api } from "@/lib/server/api";
const mine = (id: string, u: number) => and(eq(tasks.id, Number(id) || 0), eq(tasks.userId, u));
export const PATCH = api({ auth: "user", body: z.object({ done: z.boolean() }) }, async ({ user, body, params }) => { await (await getDb()).update(tasks).set({ doneAt: body.done ? new Date() : null }).where(mine(params.id, user.id)); });
export const DELETE = api({ auth: "user" }, async ({ user, params }) => { await (await getDb()).delete(tasks).where(mine(params.id, user.id)); });
