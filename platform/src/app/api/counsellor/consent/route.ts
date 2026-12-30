import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { api } from "@/lib/server/api";
export const PUT = api({ auth: "user", body: z.object({ consent: z.boolean() }) }, async ({ user, body }) => { await (await getDb()).update(users).set({ aiConsentAt: body.consent ? new Date() : null }).where(eq(users.id, user.id)); });
