import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import * as t from "@/db/schema";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getDb(), base = process.env.APP_URL || "http://localhost:3000";
  const lists = await Promise.all(([["careers", t.careers], ["courses", t.courses], ["colleges", t.colleges], ["scholarships", t.scholarships], ["exams", t.exams]] as const).map(async ([p, table]) => (await db.select({ slug: table.slug, at: table.updatedAt }).from(table).where(eq(table.published, true))).map((r) => ({ url: `${base}/${p}/${r.slug}`, lastModified: r.at }))));
  return [...["", "/careers", "/courses", "/colleges", "/scholarships", "/exams", "/apply", "/assessment", "/streams/engineering", "/streams/medical", "/streams/arts", "/updates", "/sources", "/privacy", "/terms"].map((p) => ({ url: base + p })), ...lists.flat()];
}
