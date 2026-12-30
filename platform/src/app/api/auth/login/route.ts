import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { api, ApiError, rateLimit } from "@/lib/server/api";
import { burnPassword, hashToken, verifyPassword } from "@/lib/server/crypto";
import { startSession } from "@/lib/server/session";
import { loginBody } from "@/lib/validation";

export const POST = api({ auth: "public", body: loginBody, limit: { name: "login-ip", max: 100, seconds: 900 } }, async ({ body }) => {
  await rateLimit("login:" + hashToken(body.email), 10, 900);
  const [u] = await (await getDb()).select().from(users).where(sql`lower(${users.email}) = ${body.email}`);
  const ok = u ? await verifyPassword(body.password, u.passwordHash) : await burnPassword(body.password);
  if (!ok) throw new ApiError(401, "That email and password do not match an account.");
  if (u.status !== "active") throw new ApiError(403, "This account has been suspended. Please contact the administrator.");
  await startSession(u.id);
  return { role: u.role };
});
