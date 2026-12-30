import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { passwordResets, sessions, users } from "@/db/schema";
import { api, ApiError } from "@/lib/server/api";
import { hashPassword, hashToken } from "@/lib/server/crypto";
import { password } from "@/lib/validation";

export const POST = api({ auth: "public", body: z.object({ token: z.string().max(100), password }), limit: { name: "reset", max: 20, seconds: 3600 } }, async ({ body }) => {
  const db = await getDb(), passwordHash = await hashPassword(body.password);
  await db.transaction(async (tx) => {
    // Marking the link as used and reading it is one statement, so it cannot be used twice.
    const [r] = await tx.update(passwordResets).set({ usedAt: new Date() }).where(and(eq(passwordResets.tokenHash, hashToken(body.token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date()))).returning();
    if (!r) throw new ApiError(400, "This link has expired or was already used. Ask for a new one.");
    await tx.update(users).set({ passwordHash }).where(eq(users.id, r.userId));
    await tx.delete(sessions).where(eq(sessions.userId, r.userId));
  });
});
