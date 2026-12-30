import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { readGuides } from "@/db/guides";
import * as t from "@/db/schema";
import { todayIST } from "@/lib/constants";
import { believable, holds, openRounds, sameRound, readB4s, readNsp, readPhrase, sameName, type Window } from "@/lib/live-read";
import { fetchPublic, type Fetched } from "./fetch-safe";
import { checkSource } from "./sources";

/** Hours between two automatic runs. */
export const everyHours = () => Math.min(168, Math.max(1, Number(process.env.LIVE_UPDATE_HOURS) || 6));
export const liveOn = () => (process.env.LIVE_UPDATES ?? "on").toLowerCase() !== "off";
const LAST = "live:last", LOCK = "live:lock", HOUR = 3_600_000;
type Get = (url: string) => Promise<Fetched>;
type Sch = typeof t.scholarships.$inferSelect;
export type RunResult = { at: string; dates: number; applied: number; schemes: number; pages: number; changed: number; failed: number; /** Trust scholarships waiting for an administrator. */ found?: number };

const put = async (db: Db, key: string, value: string) => { await db.insert(t.settings).values({ key, value }).onConflictDoUpdate({ target: t.settings.key, set: { value, updatedAt: new Date() } }); };
export async function lastRun(): Promise<RunResult | null> { const [r] = await (await getDb()).select().from(t.settings).where(eq(t.settings.key, LAST)); return r ? JSON.parse(r.value) : null; }

/** An administrator's own check always wins, so new dates for those records wait for a person. */
const locked = async (db: Db, type: t.EntityType, id: number) => !!(await db.select({ id: t.factSources.id }).from(t.factSources).where(and(eq(t.factSources.entityType, type), eq(t.factSources.entityId, id), eq(t.factSources.field, "dates"), eq(t.factSources.status, "admin_verified"))).limit(1)).length;
/** Puts new dates on the page and moves the students' own reminders with them. */
export async function setDates(db: Db, s: Pick<Sch, "id" | "slug" | "closesOn">, w: Window) {
  await db.update(t.scholarships).set({ opensOn: w.opensOn, closesOn: w.closesOn, dateNote: null, mode: "window", updatedAt: new Date() }).where(eq(t.scholarships.id, s.id));
  if (s.closesOn && w.closesOn) await db.update(t.tasks).set({ dueOn: w.closesOn }).where(and(eq(t.tasks.href, `/scholarships/${s.slug}`), eq(t.tasks.dueOn, s.closesOn), sql`${t.tasks.doneAt} is null`));
}
async function seen(db: Db, s: Sch, w: Window, url: string, sourceId: number | null, quote: string, today: string) {
  await db.update(t.scholarships).set({ checkedAt: new Date() }).where(eq(t.scholarships.id, s.id));
  const next = { opensOn: w.opensOn ?? (s.closesOn && w.closesOn && Date.parse(w.closesOn) - Date.parse(s.closesOn) > 150 * 24 * HOUR ? null : s.opensOn), closesOn: w.closesOn };
  // A list that stops printing a last date has closed that form. The old date stays, so the page still says when it closed.
  if (!next.closesOn || (next.closesOn === s.closesOn && next.opensOn === s.opensOn)) { await db.update(t.factSources).set({ retrievedAt: today }).where(and(eq(t.factSources.entityType, "scholarship"), eq(t.factSources.entityId, s.id), eq(t.factSources.field, "dates"), eq(t.factSources.status, "official_source"))); return 0; }
  if (!believable(next, today)) return 0;
  const hold = await locked(db, "scholarship", s.id), after = next as Record<string, unknown>;
  const [same] = await db.select({ id: t.dataUpdates.id }).from(t.dataUpdates).where(and(eq(t.dataUpdates.entityType, "scholarship"), eq(t.dataUpdates.entityId, s.id), eq(t.dataUpdates.kind, "dates"), inArray(t.dataUpdates.status, ["review", "undone", "dismissed"]), sql`${t.dataUpdates.after} = ${JSON.stringify(after)}::jsonb`)).limit(1);
  if (same) return 0; // Already waiting, or a person has turned it down.
  if (!hold) {
    await setDates(db, s, next);
    await db.delete(t.factSources).where(and(eq(t.factSources.entityType, "scholarship"), eq(t.factSources.entityId, s.id), eq(t.factSources.field, "dates")));
    await db.insert(t.factSources).values({ entityType: "scholarship", entityId: s.id, field: "dates", sourceId, status: "official_source", retrievedAt: today, note: "Read by the website itself" });
  }
  await db.insert(t.dataUpdates).values({ kind: "dates", status: hold ? "review" : "applied", sourceId, entityType: "scholarship", entityId: s.id, title: s.name, quotes: [quote], before: { opensOn: s.opensOn, closesOn: s.closesOn }, after, url });
  return hold ? 0 : 1;
}

/** Reads the dates of every scholarship that has a reader, and adds schemes that are new on the national portal. */
async function readDates(db: Db, get: Get, today: string, r: RunResult) {
  const list = await db.select().from(t.scholarships).where(isNotNull(t.scholarships.reader)), src = await db.select({ id: t.sources.id, url: t.sources.url, slug: t.sources.slug }).from(t.sources);
  const nsp = src.find((s) => s.slug === "nsp-list"), pages = new Map<string, string | null>();
  const shown = list.filter((s) => s.published), urls = [...new Set(shown.map((s) => (s.reader!.type === "nsp" ? nsp?.url : s.reader!.url)).filter((u): u is string => !!u))];
  const queue = [...urls], work = async () => { for (let u = queue.shift(); u; u = queue.shift()) try { const p = await get(u); pages.set(u, p.status === 200 ? p.body.toString("utf8") : null); } catch { pages.set(u, null); } };
  await Promise.all(Array.from({ length: 10 }, work));
  const schemes = nsp && pages.get(nsp.url) ? readNsp(pages.get(nsp.url)!) : [];
  for (const s of shown) {
    const k = s.reader!, url = k.type === "nsp" ? nsp?.url : k.url, html = url && pages.get(url); if (!html) { r.failed++; continue; }
    const hit = k.type === "nsp" ? schemes.find((x) => sameName(x.name, k.title)) : k.type === "b4s" ? readB4s(html, k.match) : readPhrase(html, k.phrase);
    if (!hit) { r.failed++; continue; }
    r.dates++;
    const quote = "quote" in hit ? (hit.quote as string) : `${hit.opensOn ? `Open from ${hit.opensOn}. ` : ""}Open till ${hit.closesOn ?? "not shown"}`;
    r.applied += await seen(db, s, hit, url!, src.find((x) => x.url === url)?.id ?? null, quote, today);
  }
  // A very short list means the portal is showing an error page, so nothing is concluded from it.
  if (schemes.length < 10 || !nsp) return;
  const skip = readGuides().nspNotForUs;
  for (const x of schemes) {
    if (skip.some((n) => holds(x.name, n)) || list.some((s) => s.reader!.type === "nsp" && sameName((s.reader as { title: string }).title, x.name))) continue;
    const name = x.name.replace(/\s*\((Merit|Welfare) Based Scheme\)\s*$/i, ""), slug = `nsp-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70)}`, url = x.guideline ?? nsp.url;
    const w = believable(x, today) ? x : { opensOn: null, closesOn: null };
    const [row] = await db.insert(t.scholarships).values({ slug, name, provider: "Listed on the National Scholarship Portal", summary: "A new scheme on the National Scholarship Portal. We have not explained it yet, so read the official guideline.", benefit: "See the official guideline.", eligibility: ["Read the official guideline. We have not checked who can apply."], rules: { other: ["Read the official guideline"] }, documents: null, mode: "window", opensOn: w.opensOn, closesOn: w.closesOn, applyUrl: url, kind: "central", reader: { type: "nsp", title: x.name }, checkedAt: new Date() }).onConflictDoNothing().returning({ id: t.scholarships.id });
    if (!row) continue;
    r.schemes++;
    await db.insert(t.factSources).values({ entityType: "scholarship", entityId: row.id, field: "dates", sourceId: nsp.id, status: "official_source", retrievedAt: today, note: "Read by the website itself" });
    await db.insert(t.dataUpdates).values({ kind: "scheme", status: "applied", sourceId: nsp.id, entityType: "scholarship", entityId: row.id, title: name, quotes: [x.name], after: { ...w }, url });
  }
}

const INDEX = "https://www.buddy4study.com/", SPOT = "live:trust-pages", PAGES_EACH = 15;
/** Looks for company and trust scholarships we do not have yet, a few pages of the public index in each run. What it finds stays hidden until an administrator has read it. */
async function findTrusts(db: Db, get: Get, today: string, r: RunResult, quick: boolean) {
  const [saved] = await db.select().from(t.settings).where(eq(t.settings.key, SPOT)); let s: { at: number; pages: string[]; next: number } = saved ? JSON.parse(saved.value) : { at: 0, pages: [], next: 0 };
  const text = async (u: string) => { try { const p = await get(u); return p.status === 200 ? p.body.toString("utf8") : ""; } catch { return ""; } };
  if (!quick && (!s.pages.length || Date.now() - s.at > 7 * 24 * HOUR)) { // The index is large and slow, so the button does not wait for it.
    const maps = [...(await text(INDEX + "sitemap.xml")).matchAll(/<loc>\s*(https:\/\/www\.buddy4study\.com\/sitemap\d+\.xml)/g)].slice(0, 40).map((m) => m[1]), found = new Set<string>();
    const q = [...maps], work = async () => { for (let u = q.shift(); u; u = q.shift()) for (const m of (await text(u)).matchAll(/https:\/\/www\.buddy4study\.com\/page\/[a-z0-9-]+/g)) found.add(m[0]); }; await Promise.all([work(), work(), work(), work()]);
    if (found.size) s = { at: Date.now(), pages: [...found].sort(), next: s.next < found.size ? s.next : 0 };
  }
  if (!s.pages.length) return;
  const todo = s.pages.slice(s.next, s.next + PAGES_EACH); s.next = s.next + PAGES_EACH >= s.pages.length ? 0 : s.next + PAGES_EACH;
  const have = await db.select({ name: t.scholarships.name, reader: t.scholarships.reader }).from(t.scholarships), queue = [...todo];
  const work = async () => { for (let url = queue.shift(); url; url = queue.shift()) for (const x of openRounds(await text(url), today)) {
    if (have.some((h) => (h.reader?.type === "b4s" && sameRound(x.title, h.reader.match)) || sameRound(x.title, h.name) || sameRound(h.name, x.title) || (h.reader?.type === "nsp" && holds(h.reader.title, x.title)))) continue;
    have.push({ name: x.title, reader: { type: "b4s", url, match: x.title } });
    const slug = `found-${x.title.toLowerCase().replace(/20\d\d([-–]\d+)?/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)}`;
    const [row] = await db.insert(t.scholarships).values({ slug, name: x.title, provider: "Listed on Buddy4Study", summary: x.benefit, benefit: x.benefit, eligibility: x.eligibility, rules: { other: ["Read “Who can apply” on the scholarship page"] }, documents: x.documents.length ? x.documents : null, mode: "window", opensOn: x.opensOn, closesOn: x.closesOn, applyUrl: url, kind: "trust", reader: { type: "b4s", url, match: x.title }, steps: ["Read who can apply, and check each point.", "Open the scholarship page and choose “Apply now”.", "Register, fill in the form and upload your papers.", "Check the preview, submit and write down the application number."], published: false }).onConflictDoNothing().returning({ id: t.scholarships.id });
    if (!row) continue;
    r.found = (r.found ?? 0) + 1;
    await db.insert(t.sources).values({ slug, title: x.title, publisher: "Buddy4Study", url, retrievedAt: today }).onConflictDoNothing();
    const [src] = await db.select({ id: t.sources.id }).from(t.sources).where(eq(t.sources.slug, slug)), about = { entityType: "scholarship" as const, entityId: row.id };
    await db.insert(t.factSources).values([...["benefit", "eligibility", "documents", "dates"].map((field) => ({ ...about, field, sourceId: src.id, status: "unverified" as const, retrievedAt: today })), { ...about, field: "steps", sourceId: null, status: "editorial" as const }]);
    await db.insert(t.dataUpdates).values({ kind: "scheme", status: "review", entityType: "scholarship", entityId: row.id, title: x.title, quotes: [`Last date ${x.closesOn}. ${x.benefit}`, ...x.eligibility].slice(0, 9), after: { opensOn: x.opensOn, closesOn: x.closesOn }, url });
  } };
  await Promise.all([work(), work(), work()]);
  await put(db, SPOT, JSON.stringify(s));
}

/** Opens the pages our facts come from, oldest check first, and keeps what is new on them. */
async function readPages(db: Db, get: Get, today: string, r: RunResult, max: number) {
  const day = new Date(Date.now() - 20 * HOUR);
  const list = await db.select().from(t.sources).where(sql`${t.sources.lastCheckedAt} is null or ${t.sources.lastCheckedAt} < ${day.toISOString()}::timestamptz`).orderBy(sql`${t.sources.slug} like 'au-syl%'`, sql`${t.sources.lastCheckedAt} nulls first`, asc(t.sources.id)).limit(max), queue = [...list];
  const work = async () => { for (let s = queue.shift(); s; s = queue.shift()) {
    const c = await checkSource(db, s, today, get); r.pages++; if (!c.ok) r.failed++; if (c.moved) r.changed++;
    if (!c.fresh.length) continue;
    const about = await db.selectDistinct({ type: t.factSources.entityType, id: t.factSources.entityId }).from(t.factSources).where(and(eq(t.factSources.sourceId, s.id), inArray(t.factSources.entityType, ["exam", "scholarship"])));
    if (!about.length) continue;
    const one = about.length === 1 ? about[0] : null;
    await db.insert(t.dataUpdates).values({ kind: "page", status: "review", sourceId: s.id, entityType: one?.type ?? null, entityId: one?.id ?? null, title: s.title, quotes: c.fresh, url: s.url });
    if (one) await (await import("./live-ai")).proposeDates(db, one, s, c.lines, today).catch((e) => console.error("Live updates: the AI reading failed.", e instanceof Error ? e.message : e));
  } };
  await Promise.all([work(), work(), work(), work(), work()]);
}

/** One full run. Only one can work at a time, even with several servers. Returns null when another run is busy. */
export async function runUpdate(o: { get?: Get; db?: Db; pages?: number; today?: string; quick?: boolean } = {}): Promise<RunResult | null> {
  const db = o.db ?? (await getDb()), today = o.today ?? todayIST(), get = o.get ?? ((u) => fetchPublic(u, { ms: 25_000 }));
  const [mine] = await db.insert(t.settings).values({ key: LOCK, value: String(process.pid) }).onConflictDoUpdate({ target: t.settings.key, set: { value: String(process.pid), updatedAt: new Date() }, setWhere: sql`${t.settings.updatedAt} < now() - interval '15 minutes'` }).returning();
  if (!mine) return null;
  const r: RunResult = { at: new Date().toISOString(), dates: 0, applied: 0, schemes: 0, pages: 0, changed: 0, failed: 0 };
  try { await readDates(db, get, today, r); await Promise.all([findTrusts(db, get, today, r, !!o.quick).catch((e) => console.error("Live updates: the search for new scholarships stopped.", e instanceof Error ? e.message : e)), readPages(db, get, today, r, o.pages ?? 40)]); r.at = new Date().toISOString(); await put(db, LAST, JSON.stringify(r)); return r; }
  finally { await db.delete(t.settings).where(eq(t.settings.key, LOCK)); }
}

/* ---------- when to run ---------- */
const mem = globalThis as unknown as { __disoviaLive?: { next: number; busy: boolean; timer?: ReturnType<typeof setInterval> } };
/** Starts a run if the last one is old enough. Called by a timer and after page views, so it also works on hosts that sleep. */
export async function maybeUpdate() {
  const m = (mem.__disoviaLive ??= { next: 0, busy: false });
  if (!liveOn() || m.busy || Date.now() < m.next) return;
  m.busy = true; m.next = Date.now() + 5 * 60_000;
  try {
    const last = await lastRun(), due = last ? Date.parse(last.at) + everyHours() * HOUR : 0;
    if (Date.now() < due) { m.next = Math.min(due, Date.now() + HOUR); return; }
    const r = await runUpdate(); if (r) console.log(`Live updates: read ${r.dates} scholarship dates and ${r.pages} official pages. ${r.applied} dates changed, ${r.schemes} new schemes, ${r.failed} could not be read.`);
  } catch (e) { console.error("Live updates: this run stopped.", e instanceof Error ? e.message : e); } finally { m.busy = false; }
}
export function startTimer() {
  const m = (mem.__disoviaLive ??= { next: 0, busy: false }); if (m.timer || !liveOn()) return;
  m.timer = setInterval(() => void maybeUpdate(), 10 * 60_000); m.timer.unref?.(); setTimeout(() => void maybeUpdate(), 20_000).unref?.();
}

/* ---------- what pages show ---------- */
export type LiveUpdate = typeof t.dataUpdates.$inferSelect & { href: string | null };
export async function recentUpdates(o: { type?: t.EntityType; id?: number; days?: number; limit?: number; sourceIds?: number[] } = {}): Promise<LiveUpdate[]> {
  const db = await getDb(), U = t.dataUpdates, own = o.id && o.type ? and(eq(U.entityType, o.type), eq(U.entityId, o.id)) : undefined;
  const rows = await db.select().from(U).where(and(inArray(U.status, ["applied", "review"]), sql`not (${U.kind} = 'scheme' and ${U.status} = 'review')`, gte(U.createdAt, new Date(Date.now() - (o.days ?? 45) * 24 * HOUR)), own && o.sourceIds?.length ? sql`(${own} or ${inArray(U.sourceId, o.sourceIds)} and ${U.kind} = 'page')` : own)).orderBy(desc(U.createdAt), desc(U.id)).limit(o.limit ?? 40);
  const slugs = new Map<string, string>();
  for (const [type, T] of [["scholarship", t.scholarships], ["exam", t.exams]] as const) { const ids = rows.filter((r) => r.entityType === type).map((r) => r.entityId!); if (ids.length) for (const x of await db.select({ id: T.id, slug: T.slug }).from(T).where(and(inArray(T.id, ids), eq(T.published, true)))) slugs.set(type + x.id, `/${type}s/${x.slug}`); }
  // Nothing about a record that is hidden from students.
  return rows.map((r) => ({ ...r, href: slugs.get(`${r.entityType}${r.entityId}`) ?? null })).filter((r) => r.href || !(r.entityType === "scholarship" || r.entityType === "exam"));
}
