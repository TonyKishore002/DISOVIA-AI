import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { getDb } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { hashToken, newToken } from "./crypto";

const COOKIE = process.env.NODE_ENV === "production" && (process.env.APP_URL ?? "").startsWith("https") ? "__Host-disovia" : "disovia";
const DAYS = 14;
export type User = { id: number; email: string; name: string; role: "student" | "admin"; aiConsentAt: Date | null };

export async function startSession(userId: number) {
  const db = await getDb();
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: COOKIE.startsWith("__Host"), path: "/", expires: expiresAt });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  jar.set(COOKIE, "", { httpOnly: true, sameSite: "lax", secure: COOKIE.startsWith("__Host"), path: "/", maxAge: 0 });
}

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db.select({ id: users.id, email: users.email, name: users.name, role: users.role, aiConsentAt: users.aiConsentAt })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date()), eq(users.status, "active")));
  return row ?? null;
});

export async function requireUser(next: string): Promise<User> {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}
export async function requireAdmin(): Promise<User> {
  const u = await requireUser("/admin");
  if (u.role !== "admin") redirect("/dashboard?denied=1");
  return u;
}
