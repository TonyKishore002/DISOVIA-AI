import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
import { hashPassword, verifyPassword } from "@/lib/server/crypto";
import { getProfile, getSensitive } from "@/lib/server/profile";
import { endSession, startSession } from "@/lib/server/session";
import { password } from "@/lib/validation";

async function confirm(id: number, pw: string) {
  const [u] = await (await getDb()).select().from(t.users).where(eq(t.users.id, id));
  if (!(await verifyPassword(pw, u.passwordHash))) throw new ApiError(400, "Your current password is not right.", { current: "Not right" });
}
/** Download everything stored about the signed-in person. */
export const GET = api({ auth: "user" }, async ({ user }) => {
  const db = await getDb(), id = user.id;
  const [[account], profile, sensitive, assessments, conversations, saved, reviews, tasks, corrections, aiGuidance] = await Promise.all([
    db.select({ name: t.users.name, email: t.users.email, role: t.users.role, createdAt: t.users.createdAt, aiConsentAt: t.users.aiConsentAt }).from(t.users).where(eq(t.users.id, id)), getProfile(id), getSensitive(id),
    db.select().from(t.assessments).where(eq(t.assessments.userId, id)),
    db.select({ title: t.conversations.title, role: t.messages.role, content: t.messages.content, at: t.messages.createdAt }).from(t.messages).innerJoin(t.conversations, eq(t.conversations.id, t.messages.conversationId)).where(eq(t.conversations.userId, id)).orderBy(t.messages.id),
    db.select().from(t.savedItems).where(eq(t.savedItems.userId, id)), db.select().from(t.reviews).where(eq(t.reviews.userId, id)), db.select().from(t.tasks).where(eq(t.tasks.userId, id)), db.select().from(t.corrections).where(eq(t.corrections.userId, id)), db.select({ kind: t.aiReports.key, content: t.aiReports.content, at: t.aiReports.createdAt }).from(t.aiReports).where(eq(t.aiReports.userId, id))]);
  return new Response(JSON.stringify({ exportedAt: new Date(), account, profile, optionalEligibility: sensitive.data, assessments, conversations, saved, reviews, tasks, corrections, aiGuidance }, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="my-disovia-data.json"', "cache-control": "no-store" } });
});
export const PUT = api({ auth: "user", body: z.object({ current: z.string().max(200), password }), limit: { name: "pw", max: 10, seconds: 3600 } }, async ({ user, body }) => {
  await confirm(user.id, body.current);
  const db = await getDb();
  await db.update(t.users).set({ passwordHash: await hashPassword(body.password) }).where(eq(t.users.id, user.id));
  await db.delete(t.sessions).where(eq(t.sessions.userId, user.id));
  await startSession(user.id);
});
export const DELETE = api({ auth: "user", body: z.object({ current: z.string().max(200) }), limit: { name: "pw", max: 10, seconds: 3600 } }, async ({ user, body }) => {
  await confirm(user.id, body.current);
  const db = await getDb();
  if (user.role === "admin") { const others = await db.select({ id: t.users.id }).from(t.users).where(and(eq(t.users.role, "admin"), eq(t.users.status, "active"), ne(t.users.id, user.id))); if (!others.length) throw new ApiError(400, "You are the only administrator. Make someone else an administrator first."); }
  await endSession();
  await db.delete(t.users).where(eq(t.users.id, user.id));
});
