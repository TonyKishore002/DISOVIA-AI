import { z } from "zod";
import { getDb } from "@/db/client";
import { subscribers } from "@/db/schema";
import { api } from "@/lib/server/api";
import { email } from "@/lib/validation";
const body = z.object({ firstName: z.string().trim().min(1, "Enter your first name").max(60), lastName: z.string().trim().max(60).optional(), email, interest: z.enum(["exams", "scholarships", "all"], "Choose one"), consent: z.literal(true, "Please tick this box to join") });
export const POST = api({ auth: "public", body, limit: { name: "subscribe", max: 30, seconds: 3600 } }, async ({ body: b }) => {
  // The reply is the same for a repeat sign-up, so the form cannot be used to find out who is on the list.
  await (await getDb()).insert(subscribers).values({ email: b.email, name: [b.firstName, b.lastName].filter(Boolean).join(" "), interest: b.interest }).onConflictDoNothing();
});
