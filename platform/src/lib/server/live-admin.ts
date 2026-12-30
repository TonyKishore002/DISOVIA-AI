import "server-only";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as t from "@/db/schema";
import { todayIST } from "@/lib/constants";
import type { Window } from "@/lib/live-read";
import { ApiError } from "./api";
import { setDates } from "./live";

export type Decision = "apply" | "dismiss" | "undo";
/** An administrator accepts, turns down or takes back something the website noticed. */
export async function decide(db: Db, userId: number, id: number, d: Decision) {
  const U = t.dataUpdates, [u] = await db.select().from(U).where(eq(U.id, id)); if (!u) throw new ApiError(404, "That update no longer exists.");
  if (d === "undo" ? u.status !== "applied" : u.status !== "review") throw new ApiError(409, "Someone has already decided this one.");
  const type = u.entityType, eid = u.entityId, checked = async () => {
    await db.delete(t.factSources).where(and(eq(t.factSources.entityType, type!), eq(t.factSources.entityId, eid!), eq(t.factSources.field, "dates")));
    await db.insert(t.factSources).values({ entityType: type!, entityId: eid!, field: "dates", sourceId: u.sourceId, status: "admin_verified", retrievedAt: todayIST(), verifiedBy: userId, verifiedAt: new Date() });
  };
  if (u.kind === "scheme" && d === "apply") {
    await db.update(t.scholarships).set({ published: true, updatedAt: new Date() }).where(eq(t.scholarships.id, eid!));
    await db.update(t.factSources).set({ status: "admin_verified", verifiedBy: userId, verifiedAt: new Date() }).where(and(eq(t.factSources.entityType, "scholarship"), eq(t.factSources.entityId, eid!), eq(t.factSources.status, "unverified")));
  }
  if (u.kind === "scheme" && d === "undo") await db.update(t.scholarships).set({ published: false, updatedAt: new Date() }).where(eq(t.scholarships.id, eid!));
  if (u.kind === "dates" && d !== "dismiss" && type === "scholarship") {
    const [s] = await db.select().from(t.scholarships).where(eq(t.scholarships.id, eid!)); if (!s) throw new ApiError(404, "That scholarship no longer exists.");
    await setDates(db, s, (d === "apply" ? u.after : u.before) as unknown as Window); if (d === "apply") await checked();
  }
  if (u.kind === "dates" && d !== "dismiss" && type === "exam") {
    const [e] = await db.select().from(t.exams).where(eq(t.exams.id, eid!)); if (!e) throw new ApiError(404, "That exam no longer exists.");
    const next = d === "undo" ? (u.before as { events: t.ExamEvent[] }).events : [...e.events.filter((x) => !(u.after as { events: t.ExamEvent[] }).events.some((y) => y.label.toLowerCase() === x.label.toLowerCase())), ...(u.after as { events: t.ExamEvent[] }).events].sort((a, b) => a.start.localeCompare(b.start));
    await db.update(t.exams).set({ events: next, updatedAt: new Date() }).where(eq(t.exams.id, e.id)); if (d === "apply") await checked();
  }
  await db.update(U).set({ status: d === "apply" ? "applied" : d === "undo" ? "undone" : "dismissed", decidedBy: userId, decidedAt: new Date() }).where(eq(U.id, id));
  return u;
}
