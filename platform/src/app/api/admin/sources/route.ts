import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { sources } from "@/db/schema";
import { todayIST } from "@/lib/constants";
import { api, ApiError, audit } from "@/lib/server/api";
import { httpsUrl } from "@/lib/validation";
export const POST = api({ auth: "admin", body: z.object({ id: z.number().int().positive().optional(), title: z.string().trim().min(3, "Enter the title of the page or document").max(200), publisher: z.string().trim().min(2, "Enter who publishes it").max(120), url: httpsUrl, kind: z.enum(["web page", "PDF", "public dashboard", "letter or email"]) }) }, async ({ user, body: { id, ...v } }) => {
  const db = await getDb();
  if (id) {
    const [old] = await db.select().from(sources).where(eq(sources.id, id)); if (!old) throw new ApiError(404, "That source no longer exists.");
    const moved = old.url !== v.url;
    await db.update(sources).set({ ...v, updatedAt: new Date(), ...(moved ? { contentHash: null, changed: false, lastStatus: null, lastError: null, lastCheckedAt: null, verifiedAt: null, verifiedBy: null } : {}) }).where(eq(sources.id, id));
    await audit(user, "source.update", `source:${id}`, { url: v.url }); return { id };
  }
  const [r] = await db.insert(sources).values({ ...v, slug: `admin-${Date.now().toString(36)}`, retrievedAt: todayIST() }).returning({ id: sources.id });
  await audit(user, "source.create", `source:${r.id}`, { url: v.url }); return r;
});
