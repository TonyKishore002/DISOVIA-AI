import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { DAYS, STRENGTHS, WORK, YEARS, assess, type Answers, type CareerInput } from "@/lib/assessment";
import { ADMIN_FIELDS, formatField, parseField } from "@/lib/admin-fields";
import { routesFor } from "@/lib/apply";
import { cleanAnswer } from "@/lib/citations";
import { parseCutoffs } from "@/lib/cutoff-csv";
import { eventStatus, examStatus, scholarshipStatus } from "@/lib/dates";
import { matchScholarship, tneaEligibility } from "@/lib/eligibility";
import { safeNext } from "@/lib/next-path";
import { todayIST } from "@/lib/constants";
import { answersBody, password, profileBody, reviewBody } from "@/lib/validation";

const careers: CareerInput[] = JSON.parse(fs.readFileSync("data/careers.json", "utf8")).map((c: CareerInput, i: number) => ({ ...c, id: i + 1 }));
const answers = (work: string[], extra: Partial<Answers> = {}): Answers => ({ work, strengths: [], ...extra });
const none = { favouriteSubjects: [], marks: [] };

describe("assessment", () => {
  it("links every kind of work to real careers, and reaches every career", () => {
    const slugs = new Set(careers.map((c) => c.slug)), used = new Set(WORK.flatMap((w) => w.careers)); for (const s of used) expect(slugs.has(s), s).toBe(true); expect([...slugs].filter((s) => !used.has(s))).toEqual([]);
  });
  it("puts careers that do the chosen work first", () => {
    for (const w of WORK) for (const x of WORK) if (w.id < x.id) { const r = assess(answers([w.id, x.id]), none, careers), top = r.matches.slice(0, 3); expect(top.every((m) => w.careers.includes(m.slug) || x.careers.includes(m.slug)), w.id + x.id).toBe(true); expect(top[0].reasons[0]).toContain("You could picture yourself"); }
    expect(assess(answers(["treat", "care"]), none, careers).matches[0].field).toBe("Health"); expect(assess(answers(["machines", "circuits"]), none, careers).matches[0].field).toBe("Engineering");
  });
  it("never lets marks change a score, only adds advice", () => {
    const p = { favouriteSubjects: ["maths", "physics"] }, a = answers(["machines", "circuits"]);
    const low = assess(a, { ...p, marks: [{ subject: "maths", mark: 20, outOf: 100 }, { subject: "physics", mark: 25, outOf: 100 }] }, careers), high = assess(a, { ...p, marks: [{ subject: "maths", mark: 100, outOf: 100 }, { subject: "physics", mark: 99, outOf: 100 }] }, careers);
    expect(low.matches.map((m) => [m.slug, m.score])).toEqual(high.matches.map((m) => [m.slug, m.score])); expect(low.matches.some((m) => m.cautions.length)).toBe(true);
  });
  it("warns about long study instead of hiding the career", () => {
    const list = careers.map((c) => ({ ...c, minYears: c.slug === "doctor" ? 5.5 : 3 })), get = (years: string) => assess(answers(["treat", "care"], { years }), none, list).matches.find((m) => m.slug === "doctor")!;
    expect(get("short").cautions[0]).toContain("5.5 years"); expect(get("short").score).toBeLessThan(get("long").score); expect(get("long").cautions).toEqual([]);
  });
  it("counts the career they would try first", () => { const a = answers(["software", "data"]), s = (first?: string) => assess({ ...a, first }, none, careers).matches.find((m) => m.slug === "cyber-security-analyst")!.score; expect(s("cyber-security-analyst")).toBeGreaterThan(s()); });
  it("keeps variety, gives reasons and scores within 0 to 1 for every kind of answer", () => {
    for (const w of WORK) for (const day of Object.keys(DAYS)) for (const years of Object.keys(YEARS)) { const r = assess(answers([w.id, "teach"], { day, years, strengths: Object.keys(STRENGTHS).slice(0, 3) as Answers["strengths"] }), none, careers), n: Record<string, number> = {}; expect(r.matches.length).toBeGreaterThanOrEqual(5); expect(r.matches.length).toBeLessThanOrEqual(8); for (const m of r.matches) { n[m.field] = (n[m.field] ?? 0) + 1; expect(m.reasons.length).toBeGreaterThan(0); expect(m.score).toBeGreaterThanOrEqual(0); expect(m.score).toBeLessThanOrEqual(1); } expect(Math.max(...Object.values(n))).toBeLessThanOrEqual(5); }
  });
  it("accepts only complete, sensible answers", () => {
    const ok = { work: ["lab", "care"], strengths: ["detail"], day: "lab", years: "medium" }; expect(answersBody.safeParse(ok).success).toBe(true);
    for (const bad of [{ work: ["lab"] }, { work: ["lab", "lab"] }, { work: ["lab", "hacking"] }, { work: WORK.slice(0, 5).map((w) => w.id) }, { strengths: [] }, { day: "x" }, { years: undefined }]) expect(answersBody.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
});
describe("how to apply", () => {
  const d = JSON.parse(fs.readFileSync("data/apply.json", "utf8")), exams = new Set([...JSON.parse(fs.readFileSync("data/exams.json", "utf8")), ...JSON.parse(fs.readFileSync("data/streams.json", "utf8")).exams].map((e: { slug: string }) => e.slug));
  it("sends every course to routes that exist", () => { for (const c of [...JSON.parse(fs.readFileSync("data/courses.json", "utf8")).map((c: object) => ({ stream: "engineering", ...c })), ...JSON.parse(fs.readFileSync("data/streams.json", "utf8")).courses]) { const r = routesFor(c); for (const s of [...r.main, ...r.also]) { expect(exams.has(s), s).toBe(true); expect(d.apply[s].steps.length, s).toBeGreaterThan(3); } if (!r.main.length) expect(r.note, c.slug).toBeTruthy(); } });
  it("knows who needs NEET", () => { const m = (slug: string) => routesFor({ slug, award: slug.toUpperCase(), stream: "medical" }).main.includes("neet-ug"); expect(["mbbs", "bds", "bsms"].every(m)).toBe(true); expect(["bnys", "bsc-nursing", "bpharm"].some(m)).toBe(false); });
  it("has valid dates in order", () => { for (const [k, a] of Object.entries<{ last: { start: string; end: string }[] }>(d.apply)) for (const e of a.last) { expect(new Date(e.start).toISOString().slice(0, 10), k).toBe(e.start); expect(e.end >= e.start, k).toBe(true); expect(e.end < "2026-12-30", k).toBe(true); } });
});
describe("eligibility", () => {
  const m = (x: number) => ["maths", "physics", "chemistry"].map((subject) => ({ subject, mark: x, outOf: 100 }));
  it("uses 45% for General and 40% for reserved communities, inclusive", () => { expect(tneaEligibility(m(45)).status).toBe("meets"); expect(tneaEligibility(m(44.9)).status).toBe("below"); expect(tneaEligibility(m(40), "BC").status).toBe("meets"); expect(tneaEligibility(m(39.9), "SC").status).toBe("below"); });
  it("computes the rank mark out of 200 and handles marks out of 200", () => { expect(tneaEligibility(m(100)).rankMark).toBe(200); expect(tneaEligibility(m(100).map((x) => ({ ...x, outOf: 200 }))).average).toBe(50); });
  it("says unknown when a mark is missing", () => { expect(tneaEligibility(m(90).slice(1))).toMatchObject({ status: "unknown", missing: ["Mathematics"] }); });
  it("matches scholarships only on known details", () => {
    const r = { incomeMax: 250000, communities: ["SC"] };
    expect(matchScholarship(r, {}).verdict).toBe("check"); expect(matchScholarship(r, { community: "SC", familyIncome: 250000 }).verdict).toBe("likely"); expect(matchScholarship(r, { community: "SC", familyIncome: 250001 }).verdict).toBe("no"); expect(matchScholarship(r, { community: "BC" }).verdict).toBe("no"); expect(matchScholarship(r, { community: "SC" }).verdict).toBe("check");
  });
});
describe("dates", () => {
  const s = (o: string | null, c: string | null, mode = "window") => scholarshipStatus({ mode, opensOn: o, closesOn: c }, "2027-01-10").status;
  it("separates open, closing, upcoming and closed", () => { expect(s("2026-12-01", "2027-01-09")).toBe("closed"); expect(s("2026-12-01", "2027-01-10")).toBe("closing"); expect(s("2026-12-01", "2027-03-01")).toBe("open"); expect(s("2027-02-01", "2027-03-01")).toBe("upcoming"); expect(s(null, null)).toBe("unknown"); expect(s(null, null, "ongoing")).toBe("ongoing"); });
  it("reads exam dates", () => { const e = [{ label: "Apply", start: "2027-01-01", end: "2027-01-10", type: "apply" as const }, { label: "Exam", start: "2027-05-01", end: "2027-05-01", type: "exam" as const }]; expect(examStatus(e, "2027-01-10")).toMatchObject({ status: "apply", daysToNext: 0 }); expect(examStatus(e, "2027-01-11")).toMatchObject({ status: "scheduled" }); expect(examStatus(e, "2027-05-02").status).toBe("over"); expect(examStatus([], "2027-01-01").status).toBe("unknown"); expect(eventStatus(e[1], "2027-05-01")).toBe("now"); });
  it("uses Indian time", () => { expect(todayIST(new Date("2026-12-31T19:00:00Z"))).toBe("2027-01-01"); });
});
describe("input safety", () => {
  it("follows only paths on this site", () => { for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/api/account", "/\nx", undefined]) expect(safeNext(bad)).toBeNull(); expect(safeNext("/colleges/x?a=1")).toBe("/colleges/x?a=1"); });
  it("removes links the lookups did not return", () => {
    const ok = new Set(["/courses/be-civil-engineering", "https://neet.nta.nic.in/"]);
    expect(cleanAnswer("See [Civil](/courses/be-civil-engineering), [fake](/courses/fake) and [NEET](https://neet.nta.nic.in/).", ok)).toBe("See [Civil](/courses/be-civil-engineering), fake and [NEET](https://neet.nta.nic.in/).");
    expect(cleanAnswer("Go to https://evil.example/pay now or https://neet.nta.nic.in/.", ok)).toBe("Go to (link removed) now or https://neet.nta.nic.in/."); expect(cleanAnswer("[x](javascript:alert(1))", ok)).not.toContain("](");
  });
  it("refuses weak passwords", () => { for (const p of ["short", "password123", "aaaaaaaaaaaa", "Disovia2027"]) expect(password.safeParse(p).success).toBe(false); expect(password.safeParse("mango tree by the river").success).toBe(true); });
  it("refuses a mark above its maximum and repeated subjects", () => { const b = { marks: [{ subject: "maths", mark: 101, outOf: 100 }], favouriteSubjects: [], interests: [], preferredCourses: [], preferredDistricts: [] }; expect(profileBody.safeParse(b).success).toBe(false); expect(profileBody.safeParse({ ...b, marks: [{ subject: "maths", mark: 9, outOf: 100 }, { subject: "maths", mark: 9, outOf: 100 }] }).success).toBe(false); expect(profileBody.safeParse({ ...b, marks: [] }).success).toBe(true); });
  it("needs a real review", () => { const r = { collegeId: 1, relation: "Graduate", rating: 4, title: "Good labs", body: "x".repeat(59), honest: true }; expect(reviewBody.safeParse(r).success).toBe(false); expect(reviewBody.safeParse({ ...r, body: "The labs were open late and staff helped us with projects. Hostel food was poor." }).success).toBe(true); });
});
describe("admin input", () => {
  it("round-trips every field of real records", () => {
    for (const [type, file] of [["course", "courses"], ["scholarship", "scholarships"], ["exam", "exams"], ["career", "careers"]] as const) for (const r of JSON.parse(fs.readFileSync(`data/${file}.json`, "utf8"))) for (const f of ADMIN_FIELDS[type]) { const v = r[f.key]; if (v === undefined || f.kind === "json") continue; const s = formatField(f, v); if (s) expect(formatField(f, parseField(f, s)), `${r.slug} ${f.key}`).toBe(s); }
  });
  it("rejects impossible dates and unsafe links", () => { const f = (t: "scholarship" | "exam", k: string) => ADMIN_FIELDS[t].find((x) => x.key === k)!; expect(() => parseField(f("scholarship", "closesOn"), "2027-02-30")).toThrow(); expect(() => parseField(f("scholarship", "applyUrl"), "javascript:alert(1)")).toThrow(); expect(() => parseField(f("exam", "events"), "Exam | 2027-05-02 | 2027-05-01 | exam")).toThrow(); expect(() => parseField(f("scholarship", "rules"), '{"incomeMx":5}')).toThrow(); });
  it("imports all cut-off rows or none", () => {
    const h = "tnea_code,branch,community,year,closing_mark\n"; expect(parseCutoffs("\uFEFF" + h + '1,"Civil, Tamil medium",bc,2025,180.5\r\n').rows).toEqual([{ code: "1", branch: "Civil, Tamil medium", community: "BC", year: 2025, mark: 180.5 }]);
    for (const bad of ["1,Civil,BC,2025,201", "1,Civil,XX,2025,100", "x,Civil,BC,2025,100", "1,Civil,BC,2025,", "1,Civil,BC,1999,100", "1,Civil,BC,2025"]) { const r = parseCutoffs(h + "2,CSE,OC,2025,190\n" + bad); expect(r.rows).toEqual([]); expect(r.errors.length).toBe(1); } expect(parseCutoffs("a,b\n1,2").errors.length).toBe(1);
  });
});
