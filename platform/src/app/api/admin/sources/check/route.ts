import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { sources } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
import { checkSource } from "@/lib/server/sources";
import { todayIST } from "@/lib/constants";
export const maxDuration = 120;
export const POST = api({ auth: "admin", body: z.object({ id: z.number().int().positive().optional() }), limit: { name: "check", max: 60, seconds: 3600 } }, async ({ user, body }) => {
  const db = await getDb();
  const list = await (body.id ? db.select().from(sources).where(eq(sources.id, body.id)) : db.select().from(sources).orderBy(sql`${sources.lastCheckedAt} nulls first`, asc(sources.id)).limit(8));
  if (!list.length) throw new ApiError(404, "That source no longer exists.");
  const out: { id: number; title: string; result: string }[] = [], queue = [...list];
  const work = async () => { for (let s = queue.shift(); s; s = queue.shift()) {
    const { result } = await checkSource(db, s, todayIST()); out.push({ id: s.id, title: s.title, result });
  } };
  await Promise.all([work(), work(), work(), work()]);
  await audit(user, "source.check", body.id ? `source:${body.id}` : "sources", { checked: out.length }); return { results: out };
});
