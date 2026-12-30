import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { handle } from "@/db/client";
import { seed } from "@/db/seed";
import { addApply } from "@/db/apply";
import { addStreams } from "@/db/streams";
import * as t from "@/db/schema";
import { FIXED_QUESTIONS, assess, type Answers } from "@/lib/assessment";
import type { Compare, Plan, Report } from "@/lib/guide-types";
import { studentContext } from "@/lib/server/ai";
import { aiSource, removeKey, saveKey, testAi } from "@/lib/server/ai-client";
import { dropReports, makeGuide, readGuide, reflect } from "@/lib/server/guide";
import { careerInputs, recommendCourses } from "@/lib/server/recommend";
import { getCollege, getExam, journeyDone, listCareers, listColleges, listCourses, listExams, streamOverview } from "@/lib/server/queries";

// A local stand-in for the Claude API. It returns whatever `reply` holds and keeps what was sent.
let h: Awaited<ReturnType<typeof handle>>, srv: http.Server, sent: { system: { text: string }[]; messages: { content: string }[]; output_config: { format?: { schema: unknown } } }[] = [], key: string | undefined, reply: unknown = {}, status = 200, stop = "end_turn", uid = 0, aid = 0;
const answers: Answers = { work: ["lab", "care"], strengths: ["empathy", "detail"], day: "lab", years: "medium", ambition: "Working in a village clinic", reflections: [{ q: "What problem would you fix?", a: "The clinic in my village has no lab" }] };
beforeAll(async () => {
  for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_PROFILE"]) delete process.env[k];
  process.env.ANTHROPIC_CONFIG_DIR = "./does-not-exist";
  srv = http.createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { sent.push(JSON.parse(b)); key = q.headers.authorization?.replace("Bearer ", ""); r.writeHead(status, { "content-type": "application/json" }); r.end(JSON.stringify(status === 200 ? { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: typeof reply === "string" ? reply : JSON.stringify(reply) }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } : { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } })); }); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  h = await handle(); await h.migrate(); await seed(h.db); await addStreams(h.db); await addApply(h.db);
  const [u] = await h.db.insert(t.users).values({ email: "kavin.private@example.com", name: "Kavin Privatename", passwordHash: "x", aiConsentAt: new Date() }).returning(); uid = u.id;
  await h.db.insert(t.studentProfiles).values({ userId: uid, stream: "pcb", favouriteSubjects: ["biology"] });
  const result = assess(answers, { favouriteSubjects: ["biology"], marks: [], stream: "pcb" }, await h.db.select().from(t.careers));
  const [a] = await h.db.insert(t.assessments).values({ userId: uid, answers, result } as typeof t.assessments.$inferInsert).returning(); aid = a.id;
}, 110_000);
afterAll(async () => { srv.close(); await h.close(); });

describe("three streams", () => {
  it("adds the records once", async () => { const n = () => h.db.select({ n: sql<number>`count(*)::int` }).from(t.colleges); const [a] = await n(); expect(await addStreams(h.db)).toBeNull(); expect(await n()).toEqual([a]); expect(a.n).toBeGreaterThan(2000); });
  it("gives every new record a source", async () => { for (const [k, T] of [["college", t.colleges], ["course", t.courses], ["exam", t.exams]] as const) expect(await h.db.select({ id: T.id }).from(T).where(sql`not exists (select 1 from fact_sources f where f.entity_type = ${k} and f.entity_id = ${T.id})`), k).toEqual([]); const [r] = await h.db.select({ n: sql<number>`count(*)::int` }).from(t.factSources).where(sql`${t.factSources.status} = 'official_source' and ${t.factSources.sourceId} is null`); expect(r.n).toBe(0); });
  it("filters by stream", async () => {
    for (const s of ["engineering", "medical", "arts"] as const) { const r = await listColleges({ stream: s, size: 50 }); expect(r.total).toBeGreaterThan(100); expect(r.rows.every((c) => c.streams.includes(s))).toBe(true); const c = await listCourses({ stream: s }); expect(c.length).toBeGreaterThan(10); expect(c.every((x) => x.stream === s)).toBe(true); expect(await streamOverview(s)).toBeTruthy(); }
    expect((await listColleges({ stream: "x' or 1=1" })).total).toBe((await listColleges({})).total);
  });
  it("shows a medical college with its courses and exams", async () => { const [r] = (await listColleges({ stream: "medical", q: "madras medical college" })).rows; const c = await getCollege(r.slug); expect(c!.programmes.length).toBeGreaterThan(0); expect((await listExams("tngasa")).length).toBeGreaterThan(0); });
});
describe("how to apply", () => {
  it("is added once and keeps an administrator's own text", async () => {
    expect(await addApply(h.db)).toBeNull(); const e = (await getExam("tnea"))!; expect(e.e.steps!.length).toBeGreaterThan(4); expect(e.facts.some((f) => f.field === "steps" && f.url)).toBe(true); expect((await getExam("tn-class-12"))!.e.events.length).toBe(3);
    await h.db.update(t.exams).set({ steps: ["Our own step"] }).where(eq(t.exams.slug, "tnea")); await h.db.delete(t.settings).where(eq(t.settings.key, "data:apply")); await addApply(h.db); expect((await getExam("tnea"))!.e.steps).toEqual(["Our own step"]);
  });
  it("suggests only degrees the student's group can enter", async () => {
    const list = await careerInputs(), base = { favouriteSubjects: ["maths"], preferredCourses: [], marks: [] }, r = assess({ ...answers, work: ["machines", "circuits"] }, { ...base }, list);
    const names = async (stream: string) => (await recommendCourses({ ...base, stream } as never, r, 6)).map((c) => c.award); expect((await names("pcmc")).some((a) => a === "B.E.")).toBe(true); expect((await names("commerce")).some((a) => /B\.(E|Tech)\./.test(a))).toBe(false);
  });
});
describe("Claude connection", () => {
  it("is off without credentials, and keeps a saved key encrypted", async () => {
    expect(await aiSource()).toBe("none"); await saveKey("sk-ant-test-abcdefghijklmnopqrstuvwxyz", uid); expect(await aiSource()).toBe("saved");
    const [row] = await h.db.select().from(t.settings).where(eq(t.settings.key, "ai:anthropic-key")); expect(row.value).not.toContain("sk-ant");
    reply = "ready"; expect(await testAi()).toMatchObject({ ok: true }); expect(key).toBe("sk-ant-test-abcdefghijklmnopqrstuvwxyz");
    status = 401; expect(await testAi("sk-ant-wrong")).toMatchObject({ ok: false, message: expect.stringContaining("did not accept") }); status = 200;
  });
});
describe("AI guidance", () => {
  it("asks two questions about the careers that came up, and falls back to the fixed one", async () => {
    const q = (n: string) => ({ q: n, options: ["A", "B", "B", " "] }); reply = { questions: [q("One?"), q("Two?")] };
    const r = await reflect(uid, answers, true); expect(r).toMatchObject({ by: "ai", questions: [{ q: "One?", options: ["A", "B"] }, { q: "Two?", options: ["A", "B"] }] }); expect(r.careers.length).toBe(5); expect(r.careers.map((c) => c.slug)).toContain("nurse"); expect(JSON.stringify(sent.at(-1))).toContain(r.careers[0].title);
    const n = sent.length; expect(await reflect(uid, answers, false)).toMatchObject({ questions: FIXED_QUESTIONS, by: "fixed" }); expect((await reflect(uid, { ...answers, ambition: "nothing, I want to die" }, true)).by).toBe("fixed"); expect(sent.length).toBe(n);
    reply = "not json"; expect((await reflect(uid, answers, true)).by).toBe("fixed"); reply = { questions: [q("Only one?")] }; expect((await reflect(uid, answers, true)).by).toBe("fixed");
  });
  it("writes a report from the student's own words, keeps only real careers and saves it", async () => {
    const real = (await listCareers()).slice(0, 4), c = (slug: string) => ({ slug, why: "w", challenge: "c", try_this: "t" });
    reply = { headline: "h", summary: "s", strengths: [{ name: "n", evidence: "e" }], careers: [...real.map((x) => c(x.slug)), c("made-up-career"), c(real[0].slug)], streams: [{ stream: "medical", fit: "strong", why: "w" }], questions: ["q"] };
    const b = { task: "report", assessmentId: aid, language: "en" } as const, r = (await makeGuide(uid, b))!; expect((r.content as Report).careers.map((x) => x.slug)).toEqual(real.map((x) => x.slug)); expect((r.content as Report).careers[0].title).toBe(real[0].title);
    const said = JSON.stringify(sent.at(-1)); expect(said).toContain("The clinic in my village has no lab"); expect(said).not.toMatch(/kavin|private/i);
    const n = sent.length; expect((await makeGuide(uid, b))!.at).toBe(r.at); expect(sent.length).toBe(n); expect((await readGuide(uid, b))!.stale).toBe(false);
    await h.db.update(t.studentProfiles).set({ favouriteSubjects: ["chemistry"] }).where(eq(t.studentProfiles.userId, uid)); expect((await readGuide(uid, b))!.stale).toBe(true); expect(await readGuide(uid + 999, b)).toBeNull();
    await dropReports(uid, aid); expect(await readGuide(uid, b)).toBeNull();
  });
  it("refuses incomplete answers and keeps plan steps on real pages", async () => {
    const [a, b] = await listCareers(), slugs = [a.slug, b.slug], cmp = { task: "compare", type: "career", slugs } as const;
    reply = { summary: "s", options: [{ slug: a.slug, choose_if: "x", think_about: "y" }], question: "q" }; await expect(makeGuide(uid, cmp)).rejects.toMatchObject({ reason: "failed" });
    reply = { summary: "s", options: slugs.map((slug) => ({ slug, choose_if: "x", think_about: "y" })), question: "q" }; expect(((await makeGuide(uid, cmp))!.content as Compare).options.length).toBe(2);
    const st = (page: string) => ({ title: "t", why: "w", when: "later", page }); reply = { message: "m", steps: [st("/careers"), st("https://fake.example"), st("/colleges/made-up")] }; expect(((await makeGuide(uid, { task: "plan" }))!.content as Plan).steps.map((x) => x.page)).toEqual(["/careers"]);
    stop = "refusal"; await expect(makeGuide(uid, { task: "plan", fresh: true })).rejects.toMatchObject({ reason: "refused" }); stop = "end_turn";
    expect(await makeGuide(uid, { task: "fit", type: "college", slug: "no-such-college" })).toBeNull(); await removeKey(); expect(await aiSource()).toBe("none");
  });
  it("tells the AI about the assessment", async () => { expect((await studentContext(uid, aid)).text).toContain("Working in a village clinic"); });
  it("tracks the journey", async () => { const d = await journeyDone(uid); expect(d.latest).toBe(aid); expect(d.done.length).toBeGreaterThan(0); expect((await journeyDone(uid + 999)).done).toEqual([]); });
});
