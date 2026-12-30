import fs from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { handle } from "@/db/client";
import { addApply } from "@/db/apply";
import { addGuides, addTrusts, readGuides } from "@/db/guides";
import { seed } from "@/db/seed";
import { addStreams } from "@/db/streams";
import * as t from "@/db/schema";
import { believable, datesIn, newLines, pageLines, openRounds, proven, sameRound, readB4s, readNsp, readPhrase } from "@/lib/live-read";
import type { Fetched } from "@/lib/server/fetch-safe";
import { recentUpdates, runUpdate } from "@/lib/server/live";
import { decide } from "@/lib/server/live-admin";

const NSP = fs.readFileSync("tests/fixtures/nsp-list.html", "utf8"), TODAY = "2026-12-30";
const round = (title: string, deadline: string, eligibility = "<ul><li>First-year degree students in Tamil Nadu</li><li>Family income up to ₹5 lakh</li></ul>") => ({ title, deadline: deadline + "T00:00:00", applicationLaunchDate: "2026-12-01", eligibility, benefits: "<p>Money for fees</p>", purposeAward: "₹20,000 a year", requiredDocument: "<ul><li>Aadhaar card</li><li>Class 12 marksheet</li></ul>" });
const TRUSTS = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { list: [round("Kaveri Trust Scholarship 2026-27", "2027-02-15"), round("Kaveri Trust Scholarship 2025-26", "2026-01-15"), round("Kaveri MBA Scholarship", "2027-02-15"), round("AICTE Saksham Scholarship 2026-27", "2027-02-15"), round("Kaveri Scholarship (M.Sc. Nursing)", "2027-02-15"), round("Kerala Merit Award", "2027-02-15"), round("Hill Award", "2027-02-15", "<li>Students living in Sikkim</li>")] } })}</script>`;
describe("readers", () => {
  it("reads Indian date styles", () => { expect(datesIn("from 31-12-2026, 5th January 2027, Dec 31, 2026, 2027-02-01 and 31/02/2027")).toEqual(["2026-12-31", "2027-01-05", "2026-12-31", "2027-02-01"]); });
  it("reads the real national portal list", () => {
    const l = readNsp(NSP), css = l.find((x) => x.name.includes("CSSS"))!; expect(l.length).toBe(31); expect(css).toMatchObject({ opensOn: "2026-06-02", closesOn: "2026-12-31" }); expect(css.guideline).toMatch(/^https:\/\/scholarships\.gov\.in\//);
    expect(l.find((x) => x.name.includes("Top Class Education For SC"))).toMatchObject({ closesOn: null });
  });
  it("reads a Buddy4Study round and an official sentence", () => {
    expect(readB4s('x"deadline":"2025-01-19","title":"Kotak Kanya Scholarship 2024","deadline":"2026-12-31","title":"Kotak Kanya Scholarship 2026-27","deadline":"2027-06-01","title":"Other"', "Kotak Kanya Scholarship")).toEqual({ opensOn: null, closesOn: "2026-12-31" });
    expect(readPhrase("<p>Apply online. Last date to apply is <b>31 Dec 2026</b>.</p>", "Last date to apply is")).toMatchObject({ closesOn: "2026-12-31", quote: "Last date to apply is 31 Dec 2026" }); expect(readPhrase("<p>Closed</p>", "Last date to apply is")).toBeNull();
  });
  it("finds open rounds that suit Tamil Nadu, and leaves out the rest", () => {
    expect(openRounds(TRUSTS, TODAY)).toEqual([{ title: "Kaveri Trust Scholarship 2026-27", opensOn: "2026-12-01", closesOn: "2027-02-15", eligibility: ["First-year degree students in Tamil Nadu", "Family income up to ₹5 lakh"], benefit: "₹20,000 a year", documents: ["Aadhaar card", "Class 12 marksheet"] }]);
    expect(openRounds("<p>no data</p>", TODAY)).toEqual([]); expect(sameRound("Kotak Kanya Scholarship 2027-28", "Kotak Kanya Scholarship 2026-27")).toBe(true);
  });
  it("does not trust strange dates", () => { expect(believable({ opensOn: null, closesOn: "2062-12-31" }, TODAY)).toBe(false); expect(believable({ opensOn: "2027-02-01", closesOn: "2027-01-01" }, TODAY)).toBe(false); });
  it("keeps only new lines about applying, and drops counters", () => {
    const now = pageLines("<p>Visitors: 991</p><li>TNEA 2027 online registration opens on 5 May 2027</li><li>Old notice 2026 result</li><p>Last updated 30/12/2026</p><p>Office holiday 2027</p><script>apply 2027</script>");
    expect(newLines("Old notice 2026 result", now, TODAY)).toEqual(["TNEA 2027 online registration opens on 5 May 2027"]);
  });
  it("accepts a date from AI only when the page prints it", () => { const l = ["Registration opens on 5 May 2027 for all"]; expect(proven(l, "Registration opens on 5 May 2027", ["2027-05-05"])).toBe(true); expect(proven(l, "Registration opens on 6 May 2027", ["2027-05-06"])).toBe(false); expect(proven(l, "Registration opens on 5 May 2027", ["2027-05-09"])).toBe(false); });
});

let h: Awaited<ReturnType<typeof handle>>, admin: number, student: number;
beforeAll(async () => { h = await handle(); await h.migrate(); await seed(h.db); await addStreams(h.db); await addApply(h.db); await addGuides(h.db); await addTrusts(h.db); const u = await h.db.insert(t.users).values([{ email: "a@example.com", name: "A", passwordHash: "x", role: "admin" }, { email: "s@example.com", name: "S", passwordHash: "x", role: "student" }]).returning(); admin = u[0].id; student = u[1].id; });
afterAll(async () => { await h.close(); });
const page = (body: string, status = 200): Fetched => ({ status, type: "text/html", body: Buffer.from(body), url: "" });
const web = (nsp: string, more: Record<string, string> = {}) => async (u: string) => { if (u in more) return page(more[u]); if (u.includes("All-Scholarships") && !u.includes("#")) return page(nsp); throw new Error("offline"); };
const one = async (slug: string) => (await h.db.select().from(t.scholarships).where(eq(t.scholarships.slug, slug)))[0];

describe("guides", () => {
  it("loads once and explains everything", async () => {
    expect(await addGuides(h.db)).toBeNull(); expect(await addTrusts(h.db)).toBeNull(); expect((await h.db.select({ id: t.scholarships.id }).from(t.scholarships)).length).toBe(89);
    for (const T of [t.courses, t.exams, t.scholarships]) expect(await h.db.select({ s: T.slug }).from(T).where(sql`${T.purpose} is null`)).toEqual([]);
    expect(await h.db.select({ s: t.scholarships.slug }).from(t.scholarships).where(sql`${t.scholarships.steps} is null or jsonb_array_length(${t.scholarships.steps}) < 3 or ${t.scholarships.documents} is null`)).toEqual([]);
    expect(await h.db.select({ s: t.scholarships.slug }).from(t.scholarships).where(sql`not exists (select 1 from fact_sources f where f.entity_type = 'scholarship' and f.entity_id = ${t.scholarships.id} and f.source_id is not null)`)).toEqual([]);
  });
  it("covers every scheme on the national list, or says why not", () => { const g = readGuides(), titles = [...g.scholarships, ...Object.values(g.existing)].flatMap((s) => (s.reader?.type === "nsp" ? [s.reader.title] : [])), key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); for (const x of readNsp(NSP)) expect(titles.some((n) => key(n) === key(x.name)) || g.nspNotForUs.some((n) => key(x.name).includes(key(n))), x.name).toBe(true); });
});
describe("live updates", () => {
  it("changes nothing when the official dates are the same", async () => { const r = (await runUpdate({ db: h.db, get: web(NSP), pages: 0, today: TODAY }))!; expect(r.schemes).toBe(0); expect(r.dates).toBeGreaterThan(14); const log = await h.db.select().from(t.dataUpdates); expect(log.filter((x) => x.kind === "scheme")).toEqual([]); expect((await one("central-sector-scheme")).checkedAt).not.toBeNull(); expect(await one("sc-top-class")).toMatchObject({ closesOn: "2026-12-11" }); });
  it("puts an extended date on the page, moves reminders and can be undone", async () => {
    const s = await one("central-sector-scheme"); await h.db.insert(t.tasks).values({ userId: student, title: "Apply", href: "/scholarships/central-sector-scheme", dueOn: "2026-12-31" });
    const later = NSP.replace(/(CSSS\)[\s\S]*?Student Application\s*(?:<[^>]*>|\s|<!--[\s\S]*?-->)*Open till[\s\S]*?)31-12-2026/, "$131-01-2027"); expect(later).not.toBe(NSP);
    expect((await runUpdate({ db: h.db, get: web(later), pages: 0, today: TODAY }))!.applied).toBe(1); expect((await one(s.slug)).closesOn).toBe("2027-01-31"); expect((await h.db.select().from(t.tasks))[0].dueOn).toBe("2027-01-31");
    const [u] = await h.db.select().from(t.dataUpdates).where(and(eq(t.dataUpdates.entityId, s.id), eq(t.dataUpdates.kind, "dates"))); expect(u).toMatchObject({ status: "applied", before: { closesOn: "2026-12-31" }, after: { closesOn: "2027-01-31" } });
    await decide(h.db, admin, u.id, "undo"); expect((await one(s.slug)).closesOn).toBe("2026-12-31");
    expect((await runUpdate({ db: h.db, get: web(later), pages: 0, today: TODAY }))!.applied).toBe(0); expect((await one(s.slug)).closesOn).toBe("2026-12-31");
  });
  it("never overwrites a date an administrator checked", async () => {
    const s = await one("icar-national-talent-ug"); await h.db.update(t.factSources).set({ status: "admin_verified" }).where(and(eq(t.factSources.entityType, "scholarship"), eq(t.factSources.entityId, s.id), eq(t.factSources.field, "dates")));
    const later = NSP.replace(/(Talent Scholarship\(Nts-Ug\)[\s\S]*?Open till[\s\S]*?)31-12-2026/i, "$115-01-2027"); expect(later).not.toBe(NSP); await runUpdate({ db: h.db, get: web(later), pages: 0, today: TODAY }); await runUpdate({ db: h.db, get: web(later), pages: 0, today: TODAY });
    expect((await one(s.slug)).closesOn).toBe("2026-12-31"); const wait = await h.db.select().from(t.dataUpdates).where(eq(t.dataUpdates.entityId, s.id)); expect(wait.map((x) => x.status)).toEqual(["review"]);
    await decide(h.db, admin, wait[0].id, "apply"); expect((await one(s.slug)).closesOn).toBe("2027-01-15");
  });
  it("adds a new scheme once, and nothing when the portal is broken", async () => {
    const extra = NSP.replace("<h6", '<h6>Brand New Scheme For Tamil Learners (Merit Based Scheme)</h6><p>Open from : 01-12-2026</p><p>Student Application Open till : 15-02-2027</p><h6');
    const n = async () => (await h.db.select({ id: t.scholarships.id }).from(t.scholarships)).length, was = await n();
    expect((await runUpdate({ db: h.db, get: web(extra), pages: 0, today: TODAY }))!.schemes).toBe(1); await runUpdate({ db: h.db, get: web(extra), pages: 0, today: TODAY }); expect(await n()).toBe(was + 1); expect(await one("nsp-brand-new-scheme-for-tamil-learners")).toMatchObject({ closesOn: "2027-02-15", published: true });
    await runUpdate({ db: h.db, get: web("<h6>Site under maintenance</h6>"), pages: 0, today: TODAY }); expect(await n()).toBe(was + 1);
  });
  it("keeps new notices from official pages, word for word", async () => {
    const [s] = await h.db.select({ id: t.sources.id, url: t.sources.url }).from(t.factSources).innerJoin(t.sources, eq(t.sources.id, t.factSources.sourceId)).where(eq(t.factSources.entityType, "exam")).limit(1);
    await h.db.update(t.sources).set({ lastCheckedAt: new Date() }); const old = () => h.db.update(t.sources).set({ lastCheckedAt: new Date(0) }).where(eq(t.sources.id, s.id));
    await old(); await runUpdate({ db: h.db, get: web(NSP, { [s.url]: "<p>Welcome to the admission site</p>" }), pages: 5, today: TODAY }); await old(); const r = await runUpdate({ db: h.db, get: web(NSP, { [s.url]: "<p>Welcome to the admission site</p><li>Online application 2027 starts on 6 May 2027</li>" }), pages: 5, today: TODAY }); expect(r!.changed).toBe(1);
    const [u] = await h.db.select().from(t.dataUpdates).where(eq(t.dataUpdates.kind, "page")); expect(u).toMatchObject({ status: "review", quotes: ["Online application 2027 starts on 6 May 2027"] });
  });
  it("finds a new trust scholarship, and shows it only after an administrator agrees", async () => {
    const more = { "https://www.buddy4study.com/sitemap.xml": "<loc>https://www.buddy4study.com/sitemap1.xml</loc>", "https://www.buddy4study.com/sitemap1.xml": "<loc>https://www.buddy4study.com/page/kaveri-trust</loc>", "https://www.buddy4study.com/page/kaveri-trust": TRUSTS }, go = () => runUpdate({ db: h.db, get: web(NSP, more), pages: 0, today: TODAY });
    expect((await go())!.found).toBe(1); expect((await go())!.found ?? 0).toBe(0); const s = await one("found-kaveri-trust-scholarship"); expect(s).toMatchObject({ published: false, closesOn: "2027-02-15" });
    const [u] = await h.db.select().from(t.dataUpdates).where(and(eq(t.dataUpdates.entityId, s.id), eq(t.dataUpdates.kind, "scheme"))); expect(u.status).toBe("review"); expect((await recentUpdates({ type: "scholarship", id: s.id })).some((x) => x.id === u.id)).toBe(false);
    await decide(h.db, admin, u.id, "apply"); expect((await one(s.slug)).published).toBe(true); expect((await recentUpdates({ type: "scholarship", id: s.id })).some((x) => x.id === u.id)).toBe(true);
    expect((await h.db.select().from(t.factSources).where(and(eq(t.factSources.entityType, "scholarship"), eq(t.factSources.entityId, s.id), eq(t.factSources.field, "eligibility"))))[0].status).toBe("admin_verified");
    await decide(h.db, admin, u.id, "undo"); expect((await one(s.slug)).published).toBe(false);
  });
  it("runs one at a time", async () => { const [a, b] = await Promise.all([runUpdate({ db: h.db, get: web(NSP), pages: 0, today: TODAY }), runUpdate({ db: h.db, get: web(NSP), pages: 0, today: TODAY })]); expect([a, b].filter(Boolean).length).toBe(1); });
});
