import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { passwordResets, users } from "@/db/schema";
import { hashToken, newToken } from "./crypto";
import { sendMail } from "./mail";

/** A private link that works once. Older unused links stop working. */
export async function resetLink(userId: number, origin: string, hours: number) {
  const db = await getDb(), token = newToken();
  await db.update(passwordResets).set({ usedAt: new Date() }).where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
  await db.insert(passwordResets).values({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + hours * 3_600_000) });
  return `${origin.replace(/\/$/, "")}/reset/${token}`;
}
/** Sends nothing, and says nothing, when no active account uses this email. */
export async function emailReset(email: string) {
  const [u] = await (await getDb()).select({ id: users.id, email: users.email, name: users.name, status: users.status }).from(users).where(sql`lower(${users.email}) = ${email}`);
  if (!u || u.status !== "active") return;
  const link = await resetLink(u.id, process.env.APP_URL!, 1);
  await sendMail(u.email, "Choose a new Disovia password", `Hello,\n\nOpen this link within one hour to choose a new password. It works once.\n\n${link}\n\nIf you did not ask for this, ignore this email. Your password stays the same.\n\nDisovia`);
}
