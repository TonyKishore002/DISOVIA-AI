import { eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { colleges, cutoffs, sources } from "@/db/schema";
import { parseCutoffs } from "@/lib/cutoff-csv";
import { api, ApiError, audit } from "@/lib/server/api";
export const POST = api({ auth: "admin", maxBytes: 4_000_000, body: z.object({ csv: z.string().min(1, "Choose a file"), sourceId: z.coerce.number("Choose a source").int().positive("Choose a source") }) }, async ({ user, body }) => {
  const db = await getDb(), [s] = await db.select({ id: sources.id }).from(sources).where(eq(sources.id, body.sourceId)); if (!s) throw new ApiError(400, "Choose the official source of this file.", { sourceId: "Choose a source" });
  const { rows, errors } = parseCutoffs(body.csv), ids = new Map((await db.select({ id: colleges.id, code: colleges.tneaCode }).from(colleges).where(isNotNull(colleges.tneaCode))).map((c) => [c.code!, c.id]));
  for (const c of new Set(rows.map((r) => r.code))) if (!ids.has(c)) errors.push(`TNEA code ${c} is not in our records`);
  if (errors.length) throw new ApiError(400, `Nothing was imported. ${errors.slice(0, 8).join(". ")}.${errors.length > 8 ? ` And ${errors.length - 8} more.` : ""}`);
  await db.transaction(async (tx) => { for (let i = 0; i < rows.length; i += 500) await tx.insert(cutoffs).values(rows.slice(i, i + 500).map((r) => ({ collegeId: ids.get(r.code)!, branch: r.branch, community: r.community, year: r.year, closingMark: r.mark, sourceId: s.id }))).onConflictDoUpdate({ target: [cutoffs.collegeId, cutoffs.branch, cutoffs.community, cutoffs.year], set: { closingMark: sql`excluded.closing_mark`, sourceId: sql`excluded.source_id` } }); });
  await audit(user, "cutoffs.import", `source:${s.id}`, { rows: rows.length }); return { imported: rows.length };
});
