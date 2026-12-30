import { z } from "zod";
import { api, ApiError, audit } from "@/lib/server/api";
import { removeKey, saveKey, testAi } from "@/lib/server/ai-client";
const limit = { name: "admin-ai", max: 20, seconds: 600 };
/** A key is tested first and stored only if Anthropic accepts it. It is never sent back to a browser or written to the log. */
export const PUT = api({ auth: "admin", limit, body: z.object({ key: z.string().trim().regex(/^sk-ant-[A-Za-z0-9_-]{20,250}$/, "This does not look like an Anthropic API key. Keys start with sk-ant-") }) }, async ({ user, body }) => {
  const r = await testAi(body.key); if (!r.ok) throw new ApiError(400, `The key was not saved. ${r.message}`);
  await saveKey(body.key, user.id); await audit(user, "ai.key_saved", "settings:ai"); return r;
});
export const POST = api({ auth: "admin", limit }, () => testAi());
export const DELETE = api({ auth: "admin", limit }, async ({ user }) => { await removeKey(); await audit(user, "ai.key_removed", "settings:ai"); });
