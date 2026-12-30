import { getDb } from "@/db/client";
import { studentProfiles } from "@/db/schema";
import { api } from "@/lib/server/api";
import { completeness } from "@/lib/server/profile";
import { profileBody } from "@/lib/validation";
export const PUT = api({ auth: "user", body: profileBody }, async ({ user, body }) => {
  const v = { ...body, updatedAt: new Date() };
  const [p] = await (await getDb()).insert(studentProfiles).values({ userId: user.id, ...v }).onConflictDoUpdate({ target: studentProfiles.userId, set: v }).returning();
  return completeness(p);
});
