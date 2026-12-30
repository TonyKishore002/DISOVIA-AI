import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { handle } from "@/db/client";
import { seed } from "@/db/seed";
import * as t from "@/db/schema";
import { decryptJson, encryptJson, hashPassword, verifyPassword } from "@/lib/server/crypto";
import { contentHash, fetchPublic, isPrivate } from "@/lib/server/fetch-safe";
import { parseAicte } from "@/lib/server/college-data";
import { listColleges, listCourses, listExams, listScholarships } from "@/lib/server/queries";
import { recommendColleges } from "@/lib/server/recommend";
import { EMPTY } from "@/lib/server/profile";
import { readRecord, recordStrings, saveRecord } from "@/lib/server/records";
import { lookup, inDistress, studentContext } from "@/lib/server/ai";

let h: Awaited<ReturnType<typeof handle>>, admin: { id: number; email: string; name: string; role: "admin"; aiConsentAt: null };
beforeAll(async () => { h = await handle(); await h.migrate(); await seed(h.db); const [u] = await h.db.insert(t.users).values({ email: "a@example.com", name: "Test admin", passwordHash: "x", role: "admin" }).returning(); admin = { id: u.id, email: u.email, name: u.name, role: "admin", aiConsentAt: null }; });
afterAll(async () => { await h.close(); });

describe("catalogue", () => {
  it("does not load twice", async () => { expect(await seed(h.db)).toBeNull(); });
  it("gives every official fact a source", async () => { const [r] = await h.db.select({ n: sql<number>`count(*)::int` }).from(t.factSources).where(sql`${t.factSources.status} <> 'editorial' and ${t.factSources.sourceId} is null`); expect(r.n).toBe(0); });
  it("never claims an administrator checked the first load", async () => { const [r] = await h.db.select({ n: sql<number>`count(*)::int` }).from(t.factSources).where(eq(t.factSources.status, "admin_verified")); expect(r.n).toBe(0); });
  it("starts with no reviews", async () => { expect(await h.db.select().from(t.reviews)).toEqual([]); });
  it("backs every published college, course, scholarship and exam with a source", async () => { for (const [k, T] of [["college", t.colleges], ["course", t.courses], ["scholarship", t.scholarships], ["exam", t.exams]] as const) { const r = await h.db.select({ id: T.id }).from(T).where(sql`not exists (select 1 from fact_sources f where f.entity_type = ${k} and f.entity_id = ${T.id})`); expect(r, k).toEqual([]); } });
  it("searches with every word and filters", async () => { const a = await listColleges({ q: "anna university" }); expect(a.total).toBeGreaterThan(0); const c = await listColleges({ district: "Madurai", course: "be-civil-engineering", size: 100 }); expect(c.total).toBeGreaterThan(0); expect(c.rows.every((r) => r.district === "Madurai")).toBe(true); expect((await listColleges({ q: "%_'; drop table colleges" })).total).toBe(0); expect((await listCourses({ q: "biotechnology" })).length).toBeGreaterThan(0); expect((await listScholarships()).length).toBe(15); expect((await listExams("neet")).length).toBe(1); });
  it("counts related rows for the right record", async () => {
    const c = (await listCourses({ q: "civil engineering" })).find((x) => x.slug === "be-civil-engineering")!; expect(c.colleges).toBe((await listColleges({ course: "be-civil-engineering", size: 1 })).total); expect(c.colleges).toBeGreaterThan(100);
    for (const r of (await listColleges({ q: "anna university", size: 5 })).rows) expect(r.programmes).toBe((await h.db.select().from(t.collegeProgrammes).where(eq(t.collegeProgrammes.collegeId, r.id))).length);
    const p = { ...EMPTY, userId: 0, updatedAt: new Date(), preferredCourses: ["be-civil-engineering"], preferredDistricts: ["Madurai"], budgetPerYear: 50000 }, rec = await recommendColleges(p, []); expect(rec.length).toBeGreaterThan(0); expect(rec.every((r) => r.district === "Madurai" && r.budget === "unknown" && r.reasons[0].includes("Civil"))).toBe(true);
    expect((await recommendColleges({ ...p, preferredCourses: [], preferredDistricts: ["Chennai"] }, [])).some((r) => r.budget !== "unknown")).toBe(true);
  });
  it("ranks numerically", async () => { const r = (await listColleges({ sort: "rank", size: 10 })).rows.map((x) => parseInt(x.nirf!.rank)); expect(r).toEqual([...r].sort((a, b) => a - b)); });
});
describe("record editing", () => {
  it("needs a source for official facts, then marks them checked", async () => {
    const [c] = await h.db.select().from(t.colleges).limit(1), v = { ...recordStrings("college", await readRecord("college", c.id)), accreditation: "NAAC A, valid to 2028" };
    await expect(saveRecord(admin, "college", c.id, { values: v, published: true, sourceId: null })).rejects.toMatchObject({ fields: { sourceId: expect.any(String) } });
    const [s] = await h.db.select().from(t.sources).limit(1); expect((await saveRecord(admin, "college", c.id, { values: v, published: true, sourceId: s.id })).changed).toEqual(["accreditation"]);
    const f = await h.db.select().from(t.factSources).where(and(eq(t.factSources.entityType, "college"), eq(t.factSources.entityId, c.id), eq(t.factSources.field, "accreditation"))); expect(f).toMatchObject([{ status: "admin_verified", verifiedBy: admin.id, sourceId: s.id }]);
    await saveRecord(admin, "college", c.id, { values: { accreditation: "" }, published: true, sourceId: null }); expect((await readRecord("college", c.id))!.accreditation).toBeNull();
    expect(await h.db.select().from(t.factSources).where(and(eq(t.factSources.entityId, c.id), eq(t.factSources.entityType, "college"), eq(t.factSources.field, "accreditation")))).toEqual([]);
  });
  it("changes nothing when nothing was edited", async () => { for (const [k, T] of [["college", t.colleges], ["course", t.courses], ["career", t.careers], ["scholarship", t.scholarships], ["exam", t.exams]] as const) { const [r] = await h.db.select({ id: T.id }).from(T).limit(1); expect((await saveRecord(admin, k, r.id, { values: recordStrings(k, await readRecord(k, r.id)), published: true, sourceId: null })).changed, k).toEqual([]); } });
  it("creates a course, with a unique address", async () => { const v = { name: "Commerce", award: "B.Com.", stream: "arts", field: "Commerce", description: "Study of trade, accounts and business." }; const a = await saveRecord(admin, "course", null, { values: v, published: false, sourceId: null }), b = await saveRecord(admin, "course", null, { values: v, published: false, sourceId: null }); expect((await readRecord("course", a.id))!.slug).toBe("b-com-commerce"); expect((await readRecord("course", b.id))!.slug).toBe("b-com-commerce-2"); });
});
describe("security helpers", () => {
  it("hashes passwords", async () => { const x = await hashPassword("mango tree by the river"); expect(x).not.toContain("mango"); expect(await verifyPassword("mango tree by the river", x)).toBe(true); expect(await verifyPassword("mango tree", x)).toBe(false); });
  it("ties encrypted details to one student", () => { const c = encryptJson({ community: "SC" }, "sensitive:1"); expect(c).not.toContain("community"); expect(decryptJson(c, "sensitive:1")).toEqual({ community: "SC" }); expect(() => decryptJson(c, "sensitive:2")).toThrow(); expect(() => decryptJson(c.slice(0, -4) + "AAAA", "sensitive:1")).toThrow(); });
  it("never lets a source check reach this machine or a private network", async () => { for (const ip of ["127.0.0.1", "10.1.1.1", "172.16.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "64:ff9b::7f00:1"]) expect(isPrivate(ip), ip).toBe(true); for (const ip of ["8.8.8.8", "2606:4700::1111"]) expect(isPrivate(ip), ip).toBe(false); for (const u of ["http://127.0.0.1/", "http://localhost/", "http://[::1]/", "file:///etc/passwd", "http://user:p@example.com/", "https://example.com:8080/", "http://2130706433/"]) await expect(fetchPublic(u), u).rejects.toThrow(); });
  it("ignores scripts when looking for page changes", () => { const x = (b: string, type = "text/html") => contentHash({ type, body: Buffer.from(b) }); expect(x("<p>Date: 5 May</p><script>a=1</script>")).toBe(x("<p>Date:  5 May</p><script>a=2</script>")); expect(x("<p>Date: 5 May</p>")).not.toBe(x("<p>Date: 6 May</p>")); });
});
describe("AICTE rows", () => { const r = (n: string, l: string, i: string) => ["1", "X", "TN", "E", "AU", l, n, "", "1st Shift", "FULL TIME", i, "", ""];
  it("keeps undergraduate rows, joins repeats and refuses unknown formats", () => { expect(parseAicte([r("CIVIL ENGINEERING", "UNDER GRADUATE", "60"), r("CIVIL ENGINEERING", "UNDER GRADUATE", "30"), r("MBA", "POST GRADUATE", "60")])).toEqual([{ name: "Civil Engineering", intake: 90, shift: "1st Shift", mode: "Full Time" }]); expect(() => parseAicte({})).toThrow(); expect(() => parseAicte([["x"]])).toThrow(); }); });
describe("counsellor", () => {
  it("finds records without AI and links only to real pages", async () => { const r = await lookup("Which colleges in Madurai offer civil engineering?"); expect(r.content).toContain("](/colleges/"); expect(r.content).toContain("not advice"); expect((await lookup("zzqx wvut")).content).toContain("nothing"); });
  it("sends no name or email, and optional details only when allowed", async () => {
    const [u] = await h.db.insert(t.users).values({ email: "priya.secret@example.com", name: "Priya Secretname", passwordHash: "x" }).returning(); await h.db.insert(t.studentProfiles).values({ userId: u.id, stream: "pcmc", marks: [{ subject: "maths", mark: 90, outOf: 100 }] });
    const s = { userId: u.id, payload: encryptJson({ community: "SC", familyIncome: 90000 }, `sensitive:${u.id}`), consentedAt: new Date(), shareWithAi: false }; await h.db.insert(t.sensitiveProfiles).values(s);
    const a = await studentContext(u.id, null); expect(a.text).toContain("Mathematics 90/100"); expect(a.text).not.toMatch(/priya|secret|90,000|Community/i); expect(a.sens).toBeNull();
    await h.db.update(t.sensitiveProfiles).set({ shareWithAi: true }).where(eq(t.sensitiveProfiles.userId, u.id)); expect((await studentContext(u.id, null)).text).toContain("₹90,000");
  });
  it("notices distress", () => { expect(inDistress("I failed and I want to die")).toBe(true); expect(inDistress("I am dying to know about design")).toBe(false); });
});
