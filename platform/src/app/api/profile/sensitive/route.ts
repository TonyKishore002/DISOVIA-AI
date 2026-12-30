import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { sensitiveProfiles } from "@/db/schema";
import { api } from "@/lib/server/api";
import { encryptJson } from "@/lib/server/crypto";
import { aad } from "@/lib/server/profile";
import { sensitiveBody } from "@/lib/validation";
export const PUT = api({ auth: "user", body: sensitiveBody }, async ({ user, body }) => {
  const v = { payload: encryptJson(body.data, aad(user.id)), shareWithAi: body.shareWithAi, consentedAt: new Date(), updatedAt: new Date() };
  await (await getDb()).insert(sensitiveProfiles).values({ userId: user.id, ...v }).onConflictDoUpdate({ target: sensitiveProfiles.userId, set: v });
});
export const DELETE = api({ auth: "user" }, async ({ user }) => { await (await getDb()).delete(sensitiveProfiles).where(eq(sensitiveProfiles.userId, user.id)); });
