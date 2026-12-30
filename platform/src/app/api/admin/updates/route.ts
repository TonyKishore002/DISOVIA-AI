import { api, ApiError, audit } from "@/lib/server/api";
import { runUpdate } from "@/lib/server/live";
export const maxDuration = 300;
/** Runs now, even when the timer is switched off. A few pages at a time, so the button answers within a minute or so. */
export const POST = api({ auth: "admin", limit: { name: "live-run", max: 12, seconds: 3600 } }, async ({ user }) => {
  const r = await runUpdate({ pages: 10, quick: true }); if (!r) throw new ApiError(409, "An update is already running. Try again in a few minutes.");
  await audit(user, "live.run", "updates", r); return r;
});
