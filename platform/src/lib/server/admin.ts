import "server-only";
import { asc, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { sources } from "@/db/schema";
export const sourceOptions = async () => (await (await getDb()).select({ id: sources.id, title: sources.title, publisher: sources.publisher }).from(sources).orderBy(sql`${sources.slug} like 'au-syl%'`, asc(sources.publisher), asc(sources.title))).map((s) => ({ id: s.id, label: `${s.publisher}: ${s.title}` }));
export async function tally(q: SQL): Promise<number> { const r = await (await getDb()).execute(q) as unknown as { rows?: { n: number }[] } & { n: number }[]; return Number((r.rows ?? r)[0].n); }
export const pageOf = (v: string | undefined) => Math.max(1, Math.min(9999, Number(v) || 1));
