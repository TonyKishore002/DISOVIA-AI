import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { assessments } from "@/db/schema";
import { AiUnavailable, aiReady } from "@/lib/server/ai-client";
import { api, ApiError } from "@/lib/server/api";
import { guideBody, makeGuide } from "@/lib/server/guide";
export const maxDuration = 300;
const WHY = { credentials: "AI guidance is not set up correctly on this website yet. Your administrator needs to check the connection.", busy: "The AI service is busy or cannot be reached. Please try again in a minute.", refused: "The AI could not write this one. The rest of this page still applies.", failed: "The AI could not finish. Please try again." };
export const POST = api({ auth: "user", body: guideBody, limit: { name: "guide", max: 40, seconds: 3600 } }, async ({ user, body }) => {
  if (!user.aiConsentAt) throw new ApiError(403, "Please agree to AI guidance first.");
  if (!(await aiReady())) throw new ApiError(503, "AI guidance is not connected on this website yet.");
  if (body.task === "report") { const [a] = await (await getDb()).select({ id: assessments.id }).from(assessments).where(and(eq(assessments.id, body.assessmentId), eq(assessments.userId, user.id))); if (!a) throw new ApiError(404, "That result no longer exists."); }
  try { const r = await makeGuide(user.id, body); if (!r) throw new ApiError(404, "That record no longer exists."); return r; }
  catch (e) { if (e instanceof AiUnavailable) throw new ApiError(e.reason === "refused" ? 422 : 503, WHY[e.reason]); throw e; }
});
