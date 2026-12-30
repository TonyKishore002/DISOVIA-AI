import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { sources } from "@/db/schema";
import { newLines, pageLines } from "@/lib/live-read";
import { contentHash, fetchPublic, type Fetched } from "./fetch-safe";

type Source = typeof sources.$inferSelect;
export type Checked = { result: string; ok: boolean; moved: boolean; fresh: string[]; lines: string[] };
/** Opens one official page and compares it with the last copy. */
export async function checkSource(db: Db, s: Source, today: string, get: (url: string) => Promise<Fetched> = fetchPublic): Promise<Checked> {
  const set: Partial<typeof sources.$inferInsert> = { lastCheckedAt: new Date(), lastError: null, lastStatus: null }, out: Checked = { result: "", ok: false, moved: false, fresh: [], lines: [] };
  try {
    const r = await get(s.url); set.lastStatus = r.status;
    if (r.status >= 200 && r.status < 300 && r.body.length) {
      const h = contentHash(r); out.ok = true; set.contentHash = h;
      if (/html/.test(r.type)) { out.lines = pageLines(r.body.toString("utf8")); set.snapshot = out.lines.join("\n").slice(0, 200_000); if (s.snapshot) out.fresh = newLines(s.snapshot, out.lines, today); }
      // A copy made with an older method cannot be compared, so it counts as a first reading.
      const known = !!s.contentHash && s.contentHash.split(":")[0] === h.split(":")[0]; out.moved = known && s.contentHash !== h;
      if (out.moved) set.changed = true;
      out.result = out.moved ? "The page has changed. Please review it." : known ? "No change." : "Reached. Later checks will compare with this copy.";
    } else out.result = set.lastError = `The website answered with status ${r.status}`;
  } catch (e) { out.result = set.lastError = (e as Error).message.slice(0, 200) || "The website could not be reached"; }
  await db.update(sources).set(set).where(eq(sources.id, s.id));
  return out;
}
