import { and, count, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { tasks } from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
export const POST = api({ auth: "user", body: z.object({ title: z.string().trim().min(2, "Write what you want to do").max(160), href: z.string().regex(/^\/[a-z0-9/-]*$/).max(200).optional(), dueOn: z.preprocess((v) => v || undefined, z.iso.date().optional()) }) }, async ({ user, body }) => {
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(tasks).where(and(eq(tasks.userId, user.id), isNull(tasks.doneAt)));
  if (n >= 100) throw new ApiError(400, "Finish or delete some steps first.");
  await db.insert(tasks).values({ userId: user.id, ...body });
});
