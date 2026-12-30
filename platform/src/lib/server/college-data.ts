import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
import { todayIST } from "@/lib/constants";
import { ApiError, audit } from "./api";
import { fetchPublic } from "./fetch-safe";
import type { User } from "./session";

export async function refreshFact(collegeId: number, field: "fees" | "programmes", sourceId: number, userId: number | null) {
  const v = { status: userId ? "admin_verified" as const : "official_source" as const, retrievedAt: todayIST(), verifiedBy: userId, verifiedAt: userId ? new Date() : null };
  await (await getDb()).insert(t.factSources).values({ entityType: "college", entityId: collegeId, field, sourceId, ...v }).onConflictDoUpdate({ target: [t.factSources.entityType, t.factSources.entityId, t.factSources.field, t.factSources.sourceId], set: v });
}
const SMALL = new Set(["and", "of", "in", "with", "the", "for"]);
const tidy = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim().replace(/[a-z][a-z.]*/g, (w, i: number) => (i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)));
export const AICTE_YEAR = "2026-27";
type Prog = { name: string; intake: number | null; shift: string; mode: string };
/** Reads AICTE's rows. Exported so the format can be tested without the network. */
export function parseAicte(rows: unknown): Prog[] {
  if (!Array.isArray(rows)) throw new Error("AICTE sent data in a format we do not know");
  const out = new Map<string, Prog>();
  for (const r of rows as unknown[][]) {
    if (!Array.isArray(r) || r.length < 11) throw new Error("AICTE sent data in a format we do not know");
    if (String(r[5]).trim().toUpperCase() !== "UNDER GRADUATE") continue;
    const name = tidy(String(r[6])), mode = tidy(String(r[9])), shift = String(r[8]), k = `${name}|${mode}|${shift}`, n = /^\d+$/.test(String(r[10])) ? Number(r[10]) : null, o = out.get(k);
    if (o) o.intake = (o.intake ?? 0) + (n ?? 0); else out.set(k, { name, mode, shift, intake: n });
  }
  return [...out.values()];
}
export async function syncAicte(user: User, collegeId: number) {
  const db = await getDb(), [c] = await db.select().from(t.colleges).where(eq(t.colleges.id, collegeId));
  if (!c) throw new ApiError(404, "That college no longer exists."); if (!c.aicteId) throw new ApiError(400, "Add the college’s AICTE permanent ID first.");
  let list: Prog[];
  try { const r = await fetchPublic(`https://facilities.aicte-india.org/dashboard/pages/php/approvedcourse.php?method=fetchdata&aicteid=${encodeURIComponent(c.aicteId)}&course=1&year=2026-2027`, { ms: 40_000 }); if (r.status !== 200) throw new Error(`AICTE answered with status ${r.status}`); list = parseAicte(JSON.parse(r.body.toString("utf8"))); }
  catch (e) { throw new ApiError(502, `Nothing was changed. ${e instanceof SyntaxError ? "AICTE sent an answer we could not read." : (e as Error).message + "."}`); }
  if (!list.length) throw new ApiError(502, "AICTE returned no undergraduate programmes for this ID, so nothing was changed.");
  const [src] = await db.select({ id: t.sources.id }).from(t.sources).where(eq(t.sources.slug, "aicte-dashboard")); if (!src) throw new ApiError(500, "The AICTE source record is missing.");
  // Course pages are linked only where the same programme name is already linked elsewhere.
  const known = new Map((await db.selectDistinct({ n: t.collegeProgrammes.name, c: t.collegeProgrammes.courseId }).from(t.collegeProgrammes).where(isNotNull(t.collegeProgrammes.courseId))).map((x) => [x.n.toLowerCase(), x.c]));
  const before = await db.select().from(t.collegeProgrammes).where(and(eq(t.collegeProgrammes.collegeId, collegeId), eq(t.collegeProgrammes.sourceId, src.id)));
  await db.transaction(async (tx) => { await tx.delete(t.collegeProgrammes).where(and(eq(t.collegeProgrammes.collegeId, collegeId), eq(t.collegeProgrammes.sourceId, src.id))); await tx.insert(t.collegeProgrammes).values(list.map((p) => ({ ...p, collegeId, courseId: known.get(p.name.toLowerCase()) ?? null, academicYear: AICTE_YEAR, sourceId: src.id }))); });
  await refreshFact(collegeId, "programmes", src.id, null);
  const key = (p: { name: string; shift: string | null; mode: string | null; intake: number | null }) => `${p.name}|${p.shift}|${p.mode}|${p.intake}`.toLowerCase(), a = new Set(before.map(key)), b = new Set(list.map(key));
  const result = { total: list.length, added: [...b].filter((x) => !a.has(x)).length, removed: [...a].filter((x) => !b.has(x)).length };
  await audit(user, "college.aicte_sync", `college:${collegeId}`, result); return result;
}
