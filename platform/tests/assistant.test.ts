import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { handle } from "@/db/client";
import { addApply } from "@/db/apply";
import { addGuides, addTrusts } from "@/db/guides";
import * as t from "@/db/schema";
import { seed } from "@/db/seed";
import { addStreams } from "@/db/streams";
import { collegeRoute } from "@/lib/apply";
import { matchScholarship } from "@/lib/eligibility";
import { updateLine, when } from "@/lib/live-text";
import { ADMIN_FIELDS, formatField, parseField } from "@/lib/admin-fields";
import { aboutStudent } from "@/lib/server/about";
import { getRecord, studentContext } from "@/lib/server/ai";
import { plainAnswer } from "@/lib/server/plain";
let h: Awaited<ReturnType<typeof handle>>, id = 0;
beforeAll(async () => { h = await handle(); await h.migrate(); await seed(h.db); await addStreams(h.db); await addApply(h.db); await addGuides(h.db); await addTrusts(h.db); const [u] = await h.db.insert(t.users).values({ email: "s@example.com", name: "Test student", passwordHash: "x" }).returning(); id = u.id; });
afterAll(async () => { await h.close(); });
const ask = async (q: string, page?: string) => (await plainAnswer(q, { userId: id, page })).content;

describe("the assistant follows the website", () => {
  it("sees every change to the profile, saved items and steps straight away", async () => {
    expect((await aboutStudent(id)).knows).toEqual([]);
    await h.db.insert(t.studentProfiles).values({ userId: id, educationLevel: "class12", stream: "pcmb", preferredDistricts: ["Madurai"], budgetPerYear: 50000 });
    expect((await aboutStudent(id)).knows.join()).toContain("Madurai"); expect((await studentContext(id, null, true, true)).text).toContain("Madurai");
    await h.db.update(t.studentProfiles).set({ stream: "commerce", preferredDistricts: ["Salem"] }).where(eq(t.studentProfiles.userId, id));
    const a = (await studentContext(id, null, true, true)).text; expect(a).toContain("Salem"); expect(a).toContain("Commerce"); expect(a).not.toContain("Madurai");
    const [c] = await h.db.select().from(t.courses).where(eq(t.courses.slug, "be-civil-engineering")); await h.db.insert(t.savedItems).values({ userId: id, entityType: "course", entityId: c.id }); await h.db.insert(t.tasks).values({ userId: id, title: "Scan my mark sheets" });
    const b = (await studentContext(id, null, true, true)).text; expect(b).toContain("[page /courses/be-civil-engineering]"); expect(b).toContain("Scan my mark sheets"); expect(b).not.toContain("Test student");
    expect((await studentContext(id, null)).text).not.toContain("Scan my mark sheets"); expect((await aboutStudent(id)).ideas[1]).toContain("B.E. Civil Engineering");
  });
  it("gives the AI the purpose and the steps", async () => {
    const c = { pages: new Map(), official: new Map() }, s = JSON.stringify(await getRecord("scholarship", "kotak-kanya", c, null)), g = JSON.stringify(await getRecord("course", "be-civil-engineering", c, null));
    expect(s).toContain("what_it_is_for"); expect(s).toMatch(/"how_to_apply":\["/); expect(g).toContain("where_people_work");
    const [x] = await h.db.select({ slug: t.colleges.slug }).from(t.colleges).where(eq(t.colleges.inTnea, true)).limit(1); expect(JSON.stringify(await getRecord("college", x.slug, c, null))).toContain("follow_exam_records\":[\"tnea");
  });
});
describe("answers without AI", () => {
  it("explains the page the student is reading", async () => {
    const how = await ask("How do I apply for this?", "/scholarships/kotak-kanya"); expect(how).toContain("**How to apply**\n1. "); expect(how).toContain("Keep these ready");
    const what = await ask("What is this course for?", "/courses/be-civil-engineering"); expect(what).toContain("Where people work with it"); expect(what).not.toContain("Step 1"); expect(what).toContain("Class 12 group does not meet");
    expect(await ask("How do I get admission here?", "/colleges/" + (await h.db.select({ s: t.colleges.slug }).from(t.colleges).where(eq(t.colleges.inTnea, true)).limit(1))[0].s)).toContain("TNEA");
    expect(await ask("Are the new dates announced?", "/exams/neet-ug")).toMatch(/dates/i);
  });
  it("finds what is named, wherever the student is", async () => {
    expect(await ask("How do I apply for tnea?", "/courses/mbbs")).toContain("](/exams/tnea)"); expect(await ask("what is viteee")).toContain("/exams/viteee"); expect(await ask("How do I apply for B.E. Civil Engineering?")).toContain("/courses/be-civil-engineering"); expect(await ask("tell me about mbbs")).toContain("/courses/mbbs"); expect((await ask("tell me about the aarohan mbbs scholarship")).startsWith("**[Aarohan")).toBe(true); for (const q of ["Which scholarships are for nursing students?", "scholarships for mbbs", "scholarships for girls"]) { const a = await ask(q); const lines = a.split("\n").filter((l) => l.startsWith("- ")); expect(lines[0], q).not.toMatch(/, closed$/); expect((a.match(/\]\(\/scholarships\//g) ?? []).length, q).toBeGreaterThan(1); } expect(await ask("pudhumai penn papers")).toContain("/scholarships/pudhumai-penn");
  });
  it("answers the question behind every button with the right record", async () => {
    const s = await h.db.select().from(t.scholarships), e = await h.db.select().from(t.exams), c = await h.db.select().from(t.courses), wrong: string[] = [];
    for (const x of s) { const a = await ask(`How do I apply for ${x.name}, step by step? What should I do first?`); if (!a.startsWith(`**[${x.name}](/scholarships/${x.slug})`) || !a.includes("How to apply")) wrong.push(x.slug); if (!(await ask(`Can I get ${x.name}? What should I check?`)).includes("Who can apply")) wrong.push("who " + x.slug); }
    for (const x of e) if (!(await ask(`How do I apply for ${x.name}?`)).includes(`](/exams/${x.slug})`)) wrong.push(x.slug);
    for (const x of c) { const n = x.name.startsWith(x.award) ? x.name : `${x.award} ${x.name}`; if (!(await ask(`What is ${n} for?`)).includes(`](/courses/${x.slug})`)) wrong.push(x.slug); }
    expect(wrong).toEqual([]);
  }, 90_000);
  it("uses the student's details for scholarships and careers", async () => {
    expect(await ask("Which scholarships fit me?")).toContain("/profile#eligibility"); expect(await ask("What careers could suit me?")).toContain("not taken the [career assessment]"); expect(await ask("What should I do next?")).toContain("(/assessment)");
    expect(await ask("Which colleges in Coimbatore teach computer science?")).toContain("](/colleges/"); expect(await ask("zzqx wvut", "/courses/mbbs")).toContain("nothing");
  });
  it("links only to pages that exist", async () => {
    for (const q of ["Which scholarships fit me?", "What should I do next?", "What is this for?", "How do I apply for this?"]) for (const [, k, s] of (await ask(q, "/courses/bsc-nursing")).matchAll(/\]\(\/(careers|courses|colleges|scholarships|exams)\/([a-z0-9-]+)\)/g)) expect((await h.db.execute(sql`select 1 from ${sql.identifier(k)} where slug = ${s} and published`) as unknown as { rows: unknown[] }).rows.length, `${k}/${s}`).toBe(1);
  });
});
describe("rules and routes", () => {
  it("never says a scholarship fits while a condition is open", () => {
    expect(matchScholarship({ gender: "female", other: ["A parent served in the police"] }, { gender: "female" }).verdict).toBe("check"); expect(matchScholarship({ gender: "female", minPercent: 60 }, { gender: "female" }).checks.at(-1)).toEqual({ label: "At least 60% in Class 12", result: "unknown" });
    expect(matchScholarship({ gender: "female", aicte: true }, { gender: "female" }).verdict).toBe("likely"); expect(matchScholarship({ other: ["x"] }, {}).verdict).toBe("check"); expect(matchScholarship({ gender: "female", other: ["x"] }, { gender: "male" }).verdict).toBe("no");
  });
  it("sends each kind of college to its real admission", async () => {
    const exams = new Set((await h.db.select({ s: t.exams.slug }).from(t.exams)).map((x) => x.s)), all = await h.db.select().from(t.colleges);
    for (const c of all) { const r = collegeRoute(c); expect(r.why.length).toBeGreaterThan(40); expect(r.exams.length > 0 || r.direct, c.name).toBe(true); for (const e of [...r.exams, ...r.also]) expect(exams.has(e), e).toBe(true); }
    const one = (re: RegExp) => collegeRoute(all.find((c) => re.test(c.name))!); expect(one(/^Indian Institute of Technology Madras/).exams).toEqual(["jee-main"]); expect(one(/^Vellore Institute of Technology/).exams).toEqual(["viteee"]); expect(one(/^Alagappa Government Arts/)).toMatchObject({ exams: ["tngasa"], direct: false }); expect(one(/^Yadava College/)).toMatchObject({ exams: [], direct: true }); expect(one(/^Sri Ramachandra Institute of Higher/).exams).toEqual(["neet-ug"]);
  });
  it("every scholarship says what it is for and how to apply", async () => { for (const s of await h.db.select().from(t.scholarships)) { expect(s.purpose, s.slug).toBeTruthy(); expect(s.steps!.length, s.slug).toBeGreaterThan(2); } for (const c of await h.db.select().from(t.courses)) expect(c.purpose && c.workplaces?.length && c.further, c.slug).toBeTruthy(); for (const e of await h.db.select().from(t.exams)) expect(e.purpose, e.slug).toBeTruthy(); });
  it("lets an administrator edit the new fields without losing anything", async () => { for (const [k, T] of [["scholarship", t.scholarships], ["course", t.courses], ["exam", t.exams]] as const) for (const r of await h.db.select().from(T)) for (const f of ADMIN_FIELDS[k].filter((x) => ["purpose", "workplaces", "further", "steps", "kind", "streams", "dateNote", "rules", "documents"].includes(x.key))) { const v = (r as Record<string, unknown>)[f.key]; if (v !== undefined) expect(parseField(f, formatField(f, v)), `${r.slug} ${f.key}`).toEqual(v); } });
});
it("describes changes in plain words", () => {
  const u = { kind: "dates" as const, status: "applied", entityType: "scholarship", before: { closesOn: "2026-10-31" }, after: { closesOn: "2026-12-31" } }; expect(updateLine(u)).toMatch(/^The last date is now 31 Dec 2026\. It was 31 Oct 2026\.$/); expect(updateLine({ ...u, status: "review" })).toContain("checking");
  const n = new Date("2026-12-30T10:00:00Z"); expect(when(new Date("2026-12-30T08:00:00Z"), n)).toMatch(/^today at 1:30/); expect(when(new Date("2026-12-29T08:00:00Z"), n)).toMatch(/^yesterday/); expect(when("2026-12-01T08:00:00Z", n)).toBe("on 1 Dec 2026");
});
