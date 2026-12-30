import { after } from "next/server";
import { z } from "zod";
import { api, ApiError, rateLimit } from "@/lib/server/api";
import { hashToken } from "@/lib/server/crypto";
import { mailReady } from "@/lib/server/mail";
import { emailReset } from "@/lib/server/resets";
import { email } from "@/lib/validation";
export const POST = api({ auth: "public", body: z.object({ email }), limit: { name: "forgot-ip", max: 20, seconds: 3600 } }, async ({ body }) => {
  if (!mailReady()) throw new ApiError(503, "This website cannot send emails yet. Please contact the administrator.");
  await rateLimit("forgot:" + hashToken(body.email), 3, 3600);
  // Sent after the reply, so neither the answer nor its speed shows whether the account exists.
  after(() => emailReset(body.email).catch((e) => console.error("Reset email failed:", e instanceof Error ? e.message : e)));
});
