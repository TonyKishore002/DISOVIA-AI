import { z } from "zod";
import type { EntityType, ExamEvent, Semester } from "@/db/schema";
import { DISTRICTS, SUBJECTS } from "./constants";
import { STRENGTHS } from "./assessment";
import { httpsUrl } from "./validation";

type Kind = "text" | "long" | "url" | "lines" | "int" | "years" | "yesno" | "date" | "select" | "events" | "semesters" | "links" | "json" | "slugs";
export type FieldDef = { key: string; label: string; kind: Kind; required?: boolean; hint?: string; options?: string[]; fact?: string; editorial?: boolean; schema?: z.ZodType; max?: number };
const score = z.number().min(-2).max(2), interest = z.number().min(1).max(7);
const RULES = z.strictObject({ gender: z.enum(["female", "male"]).optional(), incomeMax: z.number().int().positive().optional(), communities: z.array(z.enum(["OC", "BC", "BCM", "MBC", "DNC", "SC", "SCA", "ST"])).optional(), disability: z.boolean().optional(), firstGraduate: z.boolean().optional(), govtSchool: z.boolean().optional(), hardship: z.boolean().optional(), percentile80: z.boolean().optional(), aicte: z.boolean().optional(), tnea: z.boolean().optional(), notifiedInstitution: z.boolean().optional(), minPercent: z.number().min(1).max(100).optional(), other: z.array(z.string().min(3).max(200)).max(8).optional() });

/** One list drives the edit form, the server's validation and which facts need a source. */
export const ADMIN_FIELDS: Record<EntityType, FieldDef[]> = {
  college: [
    { key: "name", label: "Name", kind: "text", required: true, fact: "name" }, { key: "officialName", label: "Name in the official list", kind: "text", required: true, fact: "name" }, { key: "address", label: "Address", kind: "long", fact: "address" }, { key: "district", label: "District", kind: "select", options: DISTRICTS, fact: "district" }, { key: "website", label: "Website", kind: "url", fact: "website" },
    { key: "institutionType", label: "Type", kind: "select", options: ["Government", "Government-aided", "Private, self-financing", "Deemed university (government)", "Deemed university (private)", "Central government"], fact: "institutionType" }, { key: "streams", label: "Streams", kind: "slugs", options: ["engineering", "medical", "arts"], required: true, hint: "One on each line: engineering, medical or arts." }, { key: "affiliation", label: "Affiliation", kind: "text", fact: "affiliation" }, { key: "tneaCode", label: "TNEA code", kind: "text", fact: "tneaCode" }, { key: "inTnea", label: "Takes part in TNEA", kind: "yesno", required: true, fact: "inTnea" }, { key: "aicteId", label: "AICTE permanent ID", kind: "text", hint: "Needed to update programmes from AICTE.", fact: "aicteId" },
    { key: "autonomous", label: "Autonomous", kind: "yesno", fact: "autonomous" }, { key: "womenOnly", label: "Women only", kind: "yesno", fact: "womenOnly" }, { key: "ugIntake", label: "Approved undergraduate places", kind: "int", fact: "intake" }, { key: "accreditation", label: "Accreditation", kind: "long", hint: "For example: NAAC A+, valid until 31 March 2028.", fact: "accreditation" }, { key: "facilities", label: "Facilities", kind: "long", fact: "facilities" }, { key: "admissionNotes", label: "Admission requirements", kind: "long", fact: "admissionNotes" },
    { key: "nirf", label: "NIRF rank", kind: "json", hint: 'For example: {"rank":"12","score":61.2,"year":2025,"source":"NIRF 2025"}', schema: z.strictObject({ rank: z.string().regex(/^\d+(-\d+)?$/, "rank must look like 12 or 101-150"), category: z.string().max(40).optional(), score: z.number().nullable(), year: z.number().int(), source: z.string(), note: z.string().optional() }), fact: "ranking" },
  ],
  course: [
    { key: "name", label: "Name", kind: "text", required: true }, { key: "award", label: "Degree", kind: "text", required: true, hint: "For example: B.E., B.Sc., B.Com." }, { key: "officialName", label: "Name in the official document", kind: "text" }, { key: "field", label: "Field", kind: "text", required: true }, { key: "stream", label: "Stream", kind: "select", options: ["engineering", "medical", "arts"], required: true }, { key: "description", label: "Description in simple words", kind: "long", required: true, fact: "description", editorial: true }, { key: "durationYears", label: "Length in years", kind: "years", hint: "For example: 4 or 5.5", fact: "duration", max: 8 }, { key: "eligibility", label: "Who can apply", kind: "lines", fact: "eligibility", hint: "One rule on each line." },
    { key: "helpfulSubjects", label: "Helpful school subjects", kind: "slugs", options: Object.keys(SUBJECTS) }, { key: "curriculum", label: "Subjects by semester", kind: "semesters", fact: "curriculum", hint: "One subject on each line: semester | code | name | credits. Leave the code or credits empty if unknown." }, { key: "syllabusUrl", label: "Official syllabus link", kind: "url", fact: "curriculum" }, { key: "note", label: "Note", kind: "long" },
    { key: "purpose", label: "What this course is for", kind: "long", fact: "purpose", editorial: true }, { key: "workplaces", label: "Where people work with it", kind: "lines", fact: "purpose", editorial: true }, { key: "further", label: "What you can study next", kind: "long", fact: "purpose", editorial: true },
  ],
  career: [
    { key: "title", label: "Title", kind: "text", required: true }, { key: "field", label: "Field", kind: "text", required: true }, { key: "summary", label: "Summary", kind: "long", required: true, fact: "summary", editorial: true }, { key: "dayToDay", label: "Working day", kind: "long", required: true, fact: "day_to_day", editorial: true }, { key: "entryRoutes", label: "How to get in", kind: "lines", required: true, fact: "entry_routes", editorial: true }, { key: "progression", label: "Where it can lead", kind: "lines", required: true, fact: "progression", editorial: true },
    { key: "courses", label: "Courses that lead here", kind: "lines", hint: "Course page names, best first, one on each line. For example: be-civil-engineering" }, { key: "subjects", label: "Subjects it uses", kind: "slugs", options: Object.keys(SUBJECTS), required: true }, { key: "strengths", label: "Strengths it uses", kind: "slugs", options: Object.keys(STRENGTHS), required: true }, { key: "skills", label: "Skills", kind: "lines", fact: "skills" }, { key: "tasks", label: "Tasks", kind: "lines", fact: "tasks" }, { key: "links", label: "Official links", kind: "links", hint: "One on each line: label | https://address" },
    { key: "riasec", label: "Interest pattern", kind: "json", required: true, hint: "Scores from 1 to 7 used for matching, from O*NET.", schema: z.strictObject({ R: interest, I: interest, A: interest, S: interest, E: interest, C: interest }), fact: "interests" }, { key: "prefs", label: "Working style", kind: "json", required: true, hint: "From -2 to 2 for people, outdoors and structure.", schema: z.strictObject({ people: score, outdoors: score, structure: score }) }, { key: "onetCode", label: "O*NET code", kind: "text", required: true, fact: "skills" }, { key: "onetTitle", label: "O*NET title", kind: "text", required: true, fact: "skills" },
  ],
  scholarship: [
    { key: "name", label: "Name", kind: "text", required: true, fact: "name" }, { key: "provider", label: "Provider", kind: "text", required: true, fact: "provider" }, { key: "summary", label: "Summary", kind: "long", required: true, fact: "eligibility" }, { key: "benefit", label: "What the student gets", kind: "long", required: true, fact: "benefit" }, { key: "eligibility", label: "Who can apply", kind: "lines", required: true, fact: "eligibility" }, { key: "documents", label: "Papers needed", kind: "lines", fact: "documents" },
    { key: "mode", label: "How it runs", kind: "select", options: ["window", "admission", "ongoing"], required: true, hint: "window: has opening and closing dates. admission: applied for during admission. ongoing: no fixed date.", fact: "dates" }, { key: "opensOn", label: "Opens on", kind: "date", fact: "dates" }, { key: "closesOn", label: "Last date for students", kind: "date", fact: "dates" }, { key: "applyUrl", label: "Official link", kind: "url", required: true, fact: "eligibility" },
    { key: "rules", label: "Rules used for matching", kind: "json", required: true, hint: 'For example: {"incomeMax":250000,"communities":["SC","ST"]}. Use {} for none.', schema: RULES, fact: "eligibility" },
    { key: "kind", label: "Who gives it", kind: "select", options: ["central", "state", "trust", "loan"], required: true }, { key: "streams", label: "Streams", kind: "slugs", options: ["engineering", "medical", "arts"], hint: "One on each line. Leave empty when it is for every stream." }, { key: "purpose", label: "What it is for", kind: "long", fact: "purpose", editorial: true }, { key: "steps", label: "How to apply, step by step", kind: "lines", fact: "steps", editorial: true }, { key: "dateNote", label: "Note about the dates", kind: "long" },
  ],
  exam: [
    { key: "name", label: "Name", kind: "text", required: true, fact: "name" }, { key: "cycle", label: "Year or cycle", kind: "text", required: true, fact: "dates" }, { key: "body", label: "Run by", kind: "text", required: true, fact: "name" }, { key: "kind", label: "Kind", kind: "text", required: true, hint: "For example: Entrance exam" }, { key: "summary", label: "Summary", kind: "long", required: true, fact: "name" }, { key: "fields", label: "Fields", kind: "lines", required: true }, { key: "events", label: "Dates", kind: "events", fact: "dates", hint: "One on each line: label | start | end | type. Dates look like 2027-04-30. Type is apply, late or exam." },
    { key: "eligibility", label: "Who can take it", kind: "lines", fact: "eligibility" }, { key: "pattern", label: "Pattern", kind: "lines", fact: "pattern" }, { key: "syllabus", label: "Syllabus", kind: "lines", fact: "syllabus" }, { key: "syllabusUrl", label: "Syllabus link", kind: "url", fact: "syllabus" }, { key: "fee", label: "Fee", kind: "text", fact: "fee" }, { key: "purpose", label: "What it is for", kind: "long", fact: "purpose", editorial: true }, { key: "steps", label: "How to apply, step by step", kind: "lines", fact: "steps" }, { key: "documents", label: "Papers to keep ready", kind: "lines", fact: "documents" }, { key: "lastCycle", label: "Dates in the last cycle", kind: "events", fact: "lastCycle", hint: "Shown as a guide until new dates are announced. Same format as Dates." }, { key: "note", label: "Note", kind: "long", fact: "dates" }, { key: "officialUrl", label: "Official website", kind: "url", required: true, fact: "name" },
  ],
};
const DATE = /^\d{4}-\d{2}-\d{2}$/, realDate = (d: string) => DATE.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
const rows = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
/** Turns the text in a form box into the stored value. Throws an Error with a message for the administrator. */
export function parseField(f: FieldDef, raw: string): unknown {
  const s = raw.trim();
  if (!s) { if (f.required) throw new Error("This is required"); return f.key === "helpfulSubjects" || f.key === "streams" || f.key === "curriculum" || f.kind === "events" || f.key === "skills" || f.key === "tasks" || f.key === "links" || f.key === "courses" ? [] : null; }
  const cells = (l: string, n: number, i: number) => { const c = l.split("|").map((x) => x.trim()); if (c.length !== n) throw new Error(`Line ${i + 1} needs ${n} parts separated by |`); return c; };
  switch (f.kind) {
    case "text": if (s.length > 300) throw new Error("Too long"); return s.replace(/\s+/g, " ");
    case "long": if (s.length > 4000) throw new Error("Too long"); return s;
    case "url": { const r = httpsUrl.safeParse(s); if (!r.success) throw new Error("Enter a full web address"); return s; }
    case "lines": return rows(s);
    case "slugs": { const v = rows(s); for (const x of v) if (!f.options!.includes(x)) throw new Error(`“${x}” is not one of: ${f.options!.join(", ")}`); return [...new Set(v)]; }
    case "int": { const n = Number(s); if (!Number.isInteger(n) || n < 0 || n > (f.max ?? 100000)) throw new Error("Enter a whole number"); return n; }
    case "years": { const n = Number(s); if (!(n > 0) || n > (f.max ?? 10) || n % 0.5) throw new Error("Enter a number such as 4 or 5.5"); return n; }
    case "yesno": if (!["yes", "no"].includes(s)) throw new Error("Choose yes or no"); return s === "yes";
    case "date": if (!realDate(s)) throw new Error("Use a date like 2027-04-30"); return s;
    case "select": if (!f.options!.includes(s)) throw new Error("Choose from the list"); return s;
    case "events": return rows(s).map((l, i): ExamEvent => { const [label, start, end, type] = cells(l, 4, i); if (!label || !realDate(start) || !realDate(end) || end < start) throw new Error(`Line ${i + 1}: check the label and dates`); if (!["apply", "late", "exam"].includes(type)) throw new Error(`Line ${i + 1}: type must be apply, late or exam`); return { label, start, end, type: type as ExamEvent["type"] }; });
    case "links": return rows(s).map((l, i) => { const [label, url] = cells(l, 2, i); if (!label || !httpsUrl.safeParse(url).success) throw new Error(`Line ${i + 1}: check the label and address`); return { label, url }; });
    case "semesters": { const m = new Map<number, Semester>(); rows(s).forEach((l, i) => { const [n, code, name, credits] = cells(l, 4, i), sem = Number(n); if (!Number.isInteger(sem) || sem < 1 || sem > 12 || !name) throw new Error(`Line ${i + 1}: check the semester and name`); if (!m.has(sem)) m.set(sem, { semester: sem, subjects: [] }); m.get(sem)!.subjects.push({ code: code || null, name, credits: credits || null }); }); return [...m.values()].sort((a, b) => a.semester - b.semester); }
    case "json": { let v: unknown; try { v = JSON.parse(s); } catch { throw new Error("This is not valid JSON"); } const r = f.schema!.safeParse(v); if (!r.success) throw new Error(`${r.error.issues[0].path.join(".")} ${r.error.issues[0].message}`.trim()); return r.data; }
  }
}
export function formatField(f: FieldDef, v: unknown): string {
  if (v === null || v === undefined) return "";
  switch (f.kind) {
    case "yesno": return v ? "yes" : "no";
    case "lines": case "slugs": return (v as string[]).join("\n");
    case "events": return (v as ExamEvent[]).map((e) => [e.label, e.start, e.end, e.type].join(" | ")).join("\n");
    case "links": return (v as { label: string; url: string }[]).map((l) => `${l.label} | ${l.url}`).join("\n");
    case "semesters": return (v as Semester[]).flatMap((s) => s.subjects.map((x) => [s.semester, x.code ?? "", x.name, x.credits ?? ""].join(" | "))).join("\n");
    case "json": return JSON.stringify(v);
    default: return String(v);
  }
}
