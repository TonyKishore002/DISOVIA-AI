import "server-only";
import { DIRECT_STEPS, collegeRoute, routesFor } from "@/lib/apply";
import type { Citation, ExamEvent } from "@/db/schema";
import { fmtDate, todayIST } from "@/lib/constants";
import { eventStatus, examStatus, scholarshipStatus } from "@/lib/dates";
import { span, when } from "@/lib/live-text";
import { lookup } from "./ai";
import { moneyFor } from "./money";
import { getProfile, getSensitive } from "./profile";
import { getCareer, getCollege, getCourse, getExam, getScholarship, listColleges, listCourses, listExams, listScholarships } from "./queries";
import { blockedByGroup, latestAssessment, recommendCourses } from "./recommend";

type Answer = { content: string; citations: Citation[] };
type Kind = "careers" | "courses" | "colleges" | "scholarships" | "exams";
type Want = "apply" | "papers" | "purpose" | "dates" | "who";
const WANT: [Want, RegExp][] = [
  ["papers", /\b(papers?|documents?|certificates?)\b/], ["dates", /\b(dates?|deadline|last day|when|announced|closing|opens?)\b/],
  ["apply", /\b(apply|applying|application|admission|register|steps?|get in(to)?|join)\b/], ["who", /\b(eligib\w*|who can|can i get|qualify|suit|right for me|fit (me|it)|fits me)\b/],
  ["purpose", /\b(what is|what's|use of|used? for|purpose|explain|why|about|jobs?|simple words|benefit|scope|future)\b/]];
const list = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n"), steps = (xs: string[]) => xs.map((x, i) => `${i + 1}. ${x}`).join("\n");
const title = (c: { award: string; name: string }) => c.name.startsWith(c.award) || c.name === c.award ? c.name : `${c.award} ${c.name}`;
const NOISE = new Set("a an the by if so but not much many also before using through check start process full complete details information official website online form forms fill and or of in on at to for from with about is are was be do does did can could should would will i me my we you your it its this that these what which who how when where why tell show give find want need like please any some there get take know help more here now new latest really apply applying application admission register step steps join papers paper documents document certificate certificates date dates deadline last day announced open opens closing eligible eligibility qualify suit suits fit fits right purpose use used explain simple words benefit scope future jobs job course courses college colleges scholarship scholarships exam exams career careers degree first ready keep am study studying after choose good best".split(" "));
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);

/** The record a question is about: the one it names, or else the page the student is reading. */
async function target(low: string, page?: string): Promise<{ kind: Kind; slug: string } | null> {
  const said = ` ${words(low).join(" ")} `, ask = words(low).filter((w) => w.length > 1 && !NOISE.has(w)), here = /^\/(careers|courses|colleges|scholarships|exams)\/([a-z0-9-]+)$/.exec(page ?? "");
  if (ask.length) {
    const [ex, sc, co] = await Promise.all([listExams(), listScholarships(), listCourses({})]);
    const all = [...ex.map((x) => ({ kind: "exams" as Kind, slug: x.slug, own: x.name, name: `${x.name} ${x.slug.replace(/-/g, " ")} ${x.cycle}` })), ...sc.map((x) => ({ kind: "scholarships" as Kind, slug: x.slug, own: x.name, name: `${x.name} ${x.slug.replace(/-/g, " ")}` })), ...co.map((x) => ({ kind: "courses" as Kind, slug: x.slug, own: title(x), name: `${x.award} ${x.award.replace(/\./g, "")} ${x.name}` }))];
    // A full name inside the question settles it. The longest one wins, so "Tamil Pudhalvan" is not lost inside a longer sentence.
    const full = all.map((x) => ({ ...x, own: words(x.own).join(" ") })).filter((x) => x.own.length > 3 && said.includes(` ${x.own} `)).sort((a, b) => b.own.length - a.own.length)[0];
    if (full) return full;
    // Every word the student used must be in the name, and the shortest such name is the closest one.
    // A scholarship with "MBBS" in its name is not what "tell me about MBBS" means, and "scholarships for nursing" asks for a list.
    const money = /\bscholarships?\b/.test(low), many = /\bscholarships\b/.test(low), rank = (k: Kind) => ((k === "scholarships") === money ? 0 : 1);
    const hit = all.filter((x) => !many || x.kind !== "scholarships").map((x) => ({ ...x, w: words(x.name) })).filter((x) => ask.every((a) => x.w.includes(a))).sort((a, b) => rank(a.kind) - rank(b.kind) || a.w.length - b.w.length)[0];
    if (many) return null;
    if (hit) return hit;
    if (here && ask.length > 1) { const w = new Set(words((all.find((x) => x.kind === here[1] && x.slug === here[2])?.name ?? here[2].replace(/-/g, " ")))); if (ask.filter((a) => w.has(a)).length * 2 > ask.length) return { kind: here[1] as Kind, slug: here[2] }; }
    const name = ask.length > 1 && /college|university|institute/.test(low) ? (await listColleges({ q: ask.join(" "), size: 2 })) : null;
    if (name?.total === 1) return { kind: "colleges", slug: name.rows[0].slug };
  }
  return here && (!ask.length || /\b(this|here|it|these)\b/.test(low)) ? { kind: here[1] as Kind, slug: here[2] } : null;
}
const datesOf = (e: { events: ExamEvent[]; lastCycle: ExamEvent[]; cycle: string }, today: string) => { const next = e.events.filter((v) => eventStatus(v, today) !== "past");
  return next.length ? `**Dates**\n${list(next.map((v) => `${span(v)}: ${v.label}`))}` : `The ${e.cycle} dates ${e.events.length ? "have all passed" : "are not announced in our records yet"}.${e.lastCycle.length ? ` Last year’s dates, to help you plan:\n${list(e.lastCycle.map((v) => `${span(v)}: ${v.label}`))}` : ""}`; };

async function describe(k: Kind, slug: string, want: Set<Want>): Promise<Answer | null> {
  const today = todayIST(), all = !want.size, on = (w: Want) => all || want.has(w), out: string[] = [], official: Citation[] = [];
  const add = (...x: (string | false | null | undefined)[]) => out.push(...x.filter((y): y is string => !!y));
  if (k === "scholarships") {
    const d = await getScholarship(slug); if (!d) return null; const s = d.s, w = scholarshipStatus(s, today); official.push({ title: `${s.name}: official page`, url: s.applyUrl, external: true });
    add(`**[${s.name}](/scholarships/${s.slug})**`, on("purpose") && (s.purpose ?? s.summary), on("purpose") && `**What you get:** ${s.benefit}`, on("who") && `**Who can apply**\n${list(s.eligibility)}`,
      `**Dates:** ${s.mode === "admission" ? "you apply as part of admission" : !s.closesOn ? "no fixed last date on the official page" : `${w.status === "closed" ? "closed on" : "last date for students is"} ${fmtDate(s.closesOn)}`}.${s.checkedAt ? ` We read this on the application website ${when(s.checkedAt)}.` : ""}`,
      on("apply") && (s.steps ? `**How to apply**\n${steps(s.steps)}` : "The steps are not in our records. Follow the official website."), (on("papers") || want.has("apply")) && s.documents && `**Keep these ready**\n${list(s.documents)}`, s.kind === "loan" && "This is a loan, so it has to be paid back.");
  } else if (k === "exams") {
    const d = await getExam(slug); if (!d) return null; const e = d.e; official.push({ title: `${e.name}: official website`, url: e.officialUrl, external: true });
    add(`**[${e.name} ${e.cycle}](/exams/${e.slug})**`, on("purpose") && (e.purpose ?? e.summary), on("who") && e.eligibility && `**Who can take it**\n${list(e.eligibility)}`, (on("dates") || on("apply")) && datesOf(e, today), on("apply") && e.steps && `**How to apply**\n${steps(e.steps)}`, (on("papers") || want.has("apply")) && e.documents && `**Keep these ready**\n${list(e.documents)}`);
  } else if (k === "courses") {
    const d = await getCourse(slug); if (!d) return null; const c = d.course, way = routesFor(c), ex = (await listExams()).filter((e) => way.main.includes(e.slug)).sort((a, b) => way.main.indexOf(a.slug) - way.main.indexOf(b.slug));
    add(`**[${title(c)}](/courses/${c.slug})**`, on("purpose") && (c.purpose ?? c.description), on("purpose") && c.workplaces && `**Where people work with it**\n${list(c.workplaces)}`, on("purpose") && c.further && `**What you can study next:** ${c.further}`, on("purpose") && d.careers.length > 0 && `**Careers it can lead to:** ${d.careers.map((x) => `[${x.title}](/careers/${x.slug})`).join(", ")}`, on("who") && c.eligibility && `**Who can apply**\n${list(c.eligibility)}`);
    if (on("apply") || on("papers") || on("dates")) { add(way.note); for (const [i, e] of ex.entries()) add(`**${ex.length > 1 ? `Step ${i + 1}: ` : ""}[${e.name} ${e.cycle}](/exams/${e.slug})**`, !all && on("apply") && e.steps && steps(e.steps), !all && (on("dates") || on("apply")) && datesOf(e, today), !all && (on("papers") || on("apply")) && e.documents && `Papers: ${e.documents.join("; ")}.`); add(`[Open the full plan with dates](/apply?course=${c.slug})`); }
  } else if (k === "colleges") {
    const d = await getCollege(slug); if (!d) return null; const c = d.college, way = collegeRoute(c), ex = (await listExams()).filter((e) => way.exams.includes(e.slug)); if (c.website) official.push({ title: `${c.name}: website`, url: c.website, external: true });
    add(`**[${c.name}](/colleges/${c.slug})**${c.district ? `, ${c.district}` : ""}`, way.why, ex.length > 0 && `**Follow ${ex.length > 1 ? "the one for your course" : "this"}**\n${list(ex.map((e) => `[${e.name} ${e.cycle}](/exams/${e.slug})`))}`, way.direct && `**${ex.length ? "To apply to the college itself" : "Step by step"}**\n${steps(DIRECT_STEPS)}`, "Being able to apply is not the same as getting a seat, and we do not guess your chance.");
  } else {
    const d = await getCareer(slug); if (!d) return null; const c = d.career;
    add(`**[${c.title}](/careers/${c.slug})**`, c.summary, `**A working day:** ${c.dayToDay}`, `**How to get in**\n${list(c.entryRoutes)}`, d.courses.length > 0 && `**Courses that lead there**\n${list(d.courses.slice(0, 5).map((x) => `[${title(x)}](/courses/${x.slug})`))}`);
  }
  return { content: out.join("\n\n"), citations: official };
}

/** Answers from the records and the student's own profile, for when AI is not connected. It is never presented as AI. */
export async function plainAnswer(message: string, o: { userId: number; page?: string }): Promise<Answer> {
  const low = message.toLowerCase().replace(/’/g, "'"), today = todayIST(), want = new Set(WANT.filter(([, r]) => r.test(low)).map(([w]) => w)), me = /\b(i|me|my)\b/.test(low);
  const hit = await target(low, o.page);
  if (hit) {
    // "Is this right for me?" is answered with the student's own details, not only with the rules.
    const r = await describe(hit.kind, hit.slug, want);
    if (r) { const p = await getProfile(o.userId), a = await latestAssessment(o.userId);
      if (hit.kind === "courses" && p.stream) { const c = (await getCourse(hit.slug))!.course; if (blockedByGroup(c, p.stream)) r.content += `\n\n**For you:** your Class 12 group does not meet the usual subject rule for this course. [See courses that fit](/dashboard).`; }
      if (hit.kind === "careers" && a) { const m = a.result.matches.find((x) => x.slug === hit.slug); if (m) r.content += `\n\n**For you:** ${m.label.toLowerCase()} in your assessment. ${[...m.reasons, ...m.cautions].join(" ")}`; }
      return r; }
  }
  const money = /\b(scholarships?|fees?|money|loan|afford|pay)\b/.test(low), subject = words(low).filter((w) => w.length > 2 && !NOISE.has(w) && !["fee", "fees", "money", "loan", "afford", "pay", "next", "month", "decide", "engineering", "arts", "medical"].includes(w));
  if (money && !subject.length) {
    const s = await getSensitive(o.userId), stream = /engineering/.test(low) ? "engineering" : /medical/.test(low) ? "medical" : /\barts?\b/.test(low) ? "arts" : null, rows = await moneyFor(stream, s.stored ? s.data : null, today, 8);
    return { content: `${s.stored ? "These are open or coming up, checked against the optional details in your profile:" : "These are open or coming up. I cannot tell which fit you until you add optional details such as family income to [your profile](/profile#eligibility)."}\n\n${list(rows.map(({ s, w, m }) => `[${s.name}](/scholarships/${s.slug})${m?.verdict === "likely" ? " (fits what you told us)" : ""}${s.closesOn && w.status !== "closed" && s.mode === "window" ? `, last date ${fmtDate(s.closesOn)}` : ""}`))}\n\nOpen one and ask me “How do I apply?”, or see [all scholarships](/scholarships).`, citations: [] };
  }
  const a = await latestAssessment(o.userId), p = await getProfile(o.userId);
  if (me && !subject.length && /\b(careers?|suits?|courses?|next|month|decide|choose|do)\b/.test(low)) {
    if (/\b(next|month)\b/.test(low)) { const ex = (await listExams()).map((e) => ({ e, st: examStatus(e.events, today) })).filter((x) => x.st.next).sort((x, y) => x.st.next!.start.localeCompare(y.st.next!.start)).slice(0, 4);
      return { content: `${!a ? "**First:** take the [career assessment](/assessment). It needs about three minutes." : `**Your top matches:** ${a.result.matches.slice(0, 3).map((m) => `[${m.title}](/careers/${m.slug})`).join(", ")}. Save the ones you like, then choose a course.`}${ex.length ? `\n\n**Dates coming up**\n${list(ex.map(({ e, st }) => `[${e.name}](/exams/${e.slug}): ${st.next!.label}, ${span(st.next!)}`))}` : ""}\n\nYour own list is on [your dashboard](/dashboard), and every form is in [How to apply](/apply).`, citations: [] }; }
    if (!a) return { content: "I cannot tell yet, because you have not taken the [career assessment](/assessment). It takes about three minutes and gives you reasons, not just a list.", citations: [] };
    const rec = await recommendCourses(p, a.result, 4);
    return { content: `From your assessment on ${fmtDate(a.createdAt)}:\n\n${list(a.result.matches.slice(0, 4).map((m) => `[${m.title}](/careers/${m.slug}): ${m.label.toLowerCase()}. ${m.reasons[0] ?? ""}`))}${rec.length ? `\n\n**Courses to look at**\n${list(rec.map((r) => `[${title(r)}](/courses/${r.slug})`))}` : ""}\n\n[Read your full result](/assessment/${a.id})`, citations: [] };
  }
  return lookup(message);
}
