import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
import { hashPassword } from "@/lib/server/crypto";
import { startSession } from "@/lib/server/session";
import { registerBody } from "@/lib/validation";

export const POST = api({ auth: "public", body: registerBody, limit: { name: "register", max: 20, seconds: 3600 } }, async ({ body }) => {
  const db = await getDb();
  const [old] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${body.email}`);
  if (old) throw new ApiError(409, "An account with this email already exists. Try signing in.", { email: "Already registered" });
  const passwordHash = await hashPassword(body.password);
  const [u] = await db.insert(users).values({ email: body.email, name: body.name, passwordHash }).onConflictDoNothing().returning({ id: users.id });
  if (!u) throw new ApiError(409, "An account with this email already exists. Try signing in.");
  await startSession(u.id);
  return { next: "/profile?welcome=1" };
});
