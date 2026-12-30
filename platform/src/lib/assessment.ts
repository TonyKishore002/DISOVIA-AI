import type { Riasec, SubjectMark } from "@/db/schema";
import { SUBJECTS, type SubjectKey } from "./constants";

export type Type = keyof Riasec;
export const TYPES: Record<Type, { name: string; plain: string }> = {
  R: { name: "Practical", plain: "working with your hands, tools, machines or outdoors" },
  I: { name: "Curious", plain: "asking why, investigating and solving hard problems" },
  A: { name: "Creative", plain: "making, designing, writing or performing something original" },
  S: { name: "Supportive", plain: "helping, teaching and caring for people" },
  E: { name: "Leading", plain: "persuading, organising people and starting things" },
  C: { name: "Organised", plain: "order, accuracy, records and clear procedures" },
};
export const TYPE_KEYS = Object.keys(TYPES) as Type[];

/** Real pieces of work, each tied to the careers in our records that do it. Students pick the ones they can picture themselves doing. */
export const WORK_GROUPS = { make: "Technology, building and design", health: "Health, science and nature", people: "Business, people and public life" } as const;
export type Work = { id: string; group: keyof typeof WORK_GROUPS; text: string; types: [Type, Type]; careers: string[] };
export const WORK: Work[] = [
  { id: "software", group: "make", text: "Build an app or website, and find the bug that breaks it", types: ["I", "C"], careers: ["software-developer", "ai-engineer", "cyber-security-analyst", "network-engineer", "game-designer", "ux-designer"] },
  { id: "data", group: "make", text: "Find the pattern hidden in thousands of numbers", types: ["I", "C"], careers: ["data-scientist", "statistician", "actuary", "ai-engineer", "financial-analyst"] },
  { id: "machines", group: "make", text: "Design a vehicle, robot or machine and test it until it works", types: ["R", "I"], careers: ["mechanical-engineer", "automotive-engineer", "robotics-engineer", "aerospace-engineer", "marine-engineer", "industrial-engineer"] },
  { id: "circuits", group: "make", text: "Make a circuit, a chip or a power system do its job", types: ["R", "I"], careers: ["electrical-engineer", "electronics-engineer", "chip-designer", "biomedical-engineer", "robotics-engineer"] },
  { id: "build", group: "make", text: "Plan a building, road or bridge and watch it go up", types: ["R", "C"], careers: ["civil-engineer", "architect", "environmental-engineer", "interior-designer"] },
  { id: "plant", group: "make", text: "Turn raw materials into fuel, food, cloth or medicine", types: ["R", "I"], careers: ["chemical-engineer", "petroleum-engineer", "food-technologist", "textile-technologist", "industrial-engineer"] },
  { id: "design", group: "make", text: "Decide how a poster, dress, room or film scene should look", types: ["A", "E"], careers: ["graphic-designer", "fashion-designer", "interior-designer", "animator", "ux-designer", "game-designer", "architect"] },
  { id: "treat", group: "health", text: "Examine a patient and decide what treatment they need", types: ["I", "S"], careers: ["doctor", "dentist", "physiotherapist", "veterinarian"] },
  { id: "care", group: "health", text: "Care for people through illness or a hard time", types: ["S", "I"], careers: ["nurse", "physiotherapist", "psychologist", "social-worker"] },
  { id: "lab", group: "health", text: "Test samples or prepare medicines, where accuracy matters", types: ["I", "C"], careers: ["lab-technologist", "pharmacist", "food-technologist", "biotechnologist"] },
  { id: "discover", group: "health", text: "Run experiments to answer a question nobody has answered", types: ["I", "R"], careers: ["research-scientist", "biotechnologist", "agricultural-scientist", "statistician"] },
  { id: "land", group: "health", text: "Help farmers grow better crops, or protect land, water and animals", types: ["R", "I"], careers: ["agricultural-scientist", "agricultural-engineer", "environmental-engineer", "veterinarian"] },
  { id: "accounts", group: "people", text: "Check a company’s accounts and advise on its money", types: ["C", "E"], careers: ["chartered-accountant", "financial-analyst", "bank-officer", "actuary"] },
  { id: "business", group: "people", text: "Run a business: customers, staff, stock and profit", types: ["E", "C"], careers: ["entrepreneur", "marketing-manager", "human-resources-manager", "logistics-manager", "hotel-manager"] },
  { id: "public", group: "people", text: "Argue a case, or solve a public problem in a district", types: ["E", "S"], careers: ["lawyer", "civil-servant", "police-officer", "social-worker"] },
  { id: "teach", group: "people", text: "Explain a hard lesson until everyone understands", types: ["S", "A"], careers: ["teacher", "sports-coach", "psychologist"] },
  { id: "story", group: "people", text: "Interview people and tell a story that matters", types: ["A", "E"], careers: ["journalist", "marketing-manager", "social-worker"] },
  { id: "uniform", group: "people", text: "Fly, sail or serve in uniform, where discipline matters", types: ["R", "E"], careers: ["pilot", "defence-officer", "police-officer", "marine-engineer"] },
  { id: "host", group: "people", text: "Cook, host or coach, and give people a day they enjoy", types: ["E", "S"], careers: ["chef", "hotel-manager", "sports-coach"] },
];

export const STRENGTHS = {
  analytical: "Working through problems logically", creative: "Coming up with original ideas", communication: "Explaining things clearly", hands_on: "Making or fixing things by hand",
  organising: "Planning and staying organised", empathy: "Understanding how others feel", leadership: "Taking charge of a group", detail: "Noticing small mistakes",
} as const;
export type Strength = keyof typeof STRENGTHS;

export const PREFERENCES = {
  people: { question: "How would you like to spend most of a working day?", options: [[-2, "Mostly on my own"], [0, "A mix"], [2, "With people all day"]] },
  outdoors: { question: "Where would you like to work?", options: [[-2, "Indoors, at a desk or lab"], [0, "A bit of both"], [2, "Outdoors or on the move"]] },
  structure: { question: "What kind of work suits you?", options: [[-2, "New and open-ended"], [0, "A balance"], [2, "Clear steps and routines"]] },
} as const;
export type Pref = keyof typeof PREFERENCES;
/** One question about the working day. Each answer says something about people, place and routine. */
export const DAYS: Record<string, { text: string; prefs: Partial<Record<Pref, number>> }> = {
  desk: { text: "At a desk, concentrating", prefs: { people: -1, outdoors: -2 } }, people: { text: "With people most of the day", prefs: { people: 2 } }, lab: { text: "In a lab, hospital or workshop", prefs: { outdoors: -1, structure: 1 } },
  outside: { text: "Outdoors or on the move", prefs: { outdoors: 2 } }, open: { text: "I do not mind", prefs: {} },
};
export const YEARS: Record<string, { text: string; max: number }> = { short: { text: "About 3 years", max: 3 }, medium: { text: "4 to 5 years", max: 5 }, long: { text: "As long as it takes", max: 99 } };
export const PICK = { workMin: 2, workMax: 4, strengths: 3 } as const;

export type Answers = { work: string[]; strengths: Strength[]; day?: string; years?: string; ambition?: string; /** The career they would try first, from those that came up. */ first?: string; reflections?: { q: string; a: string }[] };
export type Question = { q: string; options: string[] };
/** Asked when AI questions are not available. */
export const FIXED_QUESTIONS: Question[] = [{ q: "What worries you most about choosing a career?", options: ["The cost of studying", "Entrance exams", "My marks", "What my family will think", "Finding a job afterwards", "Nothing much"] }];
export type ProfileInput = { favouriteSubjects: string[]; marks: SubjectMark[]; stream?: string | null };
export type CareerInput = { id: number; slug: string; title: string; field: string; riasec: Riasec; subjects: string[]; strengths: string[]; prefs: Record<Pref, number>; /** Length of the shortest linked course. */ minYears?: number | null };

export function interestVector(a: Answers): Riasec {
  const v = Object.fromEntries(TYPE_KEYS.map((k) => [k, 0])) as Riasec;
  for (const w of WORK) if (a.work.includes(w.id)) { v[w.types[0]] += 2; v[w.types[1]] += 1; }
  const most = Math.max(...Object.values(v), 1);
  for (const k of TYPE_KEYS) v[k] = 1 + (4 * v[k]) / most;
  return v;
}

function correlation(a: number[], b: number[]) {
  const m = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const ma = m(a), mb = m(b);
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da < 1e-9 || db < 1e-9 ? null : n / Math.sqrt(da * db);
}

export const WEIGHTS = { work: 40, interests: 20, subjects: 20, strengths: 15, preferences: 5 } as const;
/** Results saved before the shorter assessment used these. */
export const OLD_WEIGHTS = { work: 0, interests: 50, subjects: 20, strengths: 20, preferences: 10 } as const;
export type Part = keyof typeof WEIGHTS;
export type CareerMatch = { careerId: number; slug: string; title: string; field: string; score: number; label: "Strong match" | "Good match" | "Worth exploring"; parts: Partial<Record<Part, number>>; reasons: string[]; cautions: string[]; namedByYou: boolean };
export type AssessmentResult = { version: 1 | 2; vector: Riasec; top: Type[]; flat: boolean; matches: CareerMatch[]; usedProfile: { subjects: boolean; marks: boolean } };

export function assess(a: Answers, p: ProfileInput, careers: CareerInput[], limit = 8): AssessmentResult {
  const vector = interestVector(a);
  const top = [...TYPE_KEYS].sort((x, y) => vector[y] - vector[x]);
  const picked = WORK.filter((w) => a.work.includes(w.id)), wanted = new Set(picked.flatMap((w) => w.careers)), fields = new Set(careers.filter((c) => wanted.has(c.slug)).map((c) => c.field));
  const prefs = DAYS[a.day ?? ""]?.prefs ?? {}, most = YEARS[a.years ?? ""]?.max ?? 99;
  const ambition = (a.ambition ?? "").toLowerCase();
  const pct = new Map(p.marks.filter((m) => m.outOf > 0).map((m) => [m.subject, (m.mark / m.outOf) * 100]));

  const matches = careers.map((c): CareerMatch => {
    const parts: Partial<Record<Part, number>> = {};
    const hits = picked.filter((w) => w.careers.includes(c.slug));
    if (picked.length) parts.work = hits.length ? Math.min(1, 0.7 + 0.15 * hits.length + (hits.some((w) => w.careers[0] === c.slug) ? 0.05 : 0)) : fields.has(c.field) ? 0.3 : 0;
    const r = correlation(TYPE_KEYS.map((t) => vector[t]), TYPE_KEYS.map((t) => c.riasec[t]));
    if (r !== null) parts.interests = (r + 1) / 2;
    const liked = c.subjects.filter((s) => p.favouriteSubjects.includes(s));
    if (p.favouriteSubjects.length) parts.subjects = Math.min(1, liked.length / Math.min(2, c.subjects.length));
    const strong = c.strengths.filter((x) => a.strengths.includes(x as Strength));
    if (a.strengths.length) parts.strengths = Math.min(1, strong.length / Math.min(2, c.strengths.length, a.strengths.length));
    const pk = (Object.keys(PREFERENCES) as Pref[]).filter((k) => typeof prefs[k] === "number");
    if (pk.length) parts.preferences = 1 - pk.reduce((s, k) => s + Math.abs(prefs[k]! - c.prefs[k]) / 4, 0) / pk.length;

    let total = 0, weight = 0;
    for (const k of Object.keys(parts) as Part[]) { total += parts[k]! * WEIGHTS[k]; weight += WEIGHTS[k]; }
    const words = c.title.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 4 && !["engineer", "manager", "officer", "scientist", "analyst", "designer", "school", "specialist"].includes(w));
    const namedByYou = ambition.length > 2 && (ambition.includes(c.title.toLowerCase()) || words.some((w) => ambition.includes(w)));
    const base = Math.min(1, (weight ? total / weight : 0.5) + (namedByYou ? 0.05 : 0) + (a.first === c.slug ? 0.06 : 0));
    const long = !!c.minYears && c.minYears > most, score = Math.max(0, base - (long ? 0.06 : 0));

    const shared = [...TYPE_KEYS].sort((x, y) => c.riasec[y] - c.riasec[x]).slice(0, 2).filter((t) => top.slice(0, 3).includes(t) && vector[t] >= 3);
    const reasons: string[] = [];
    if (a.first === c.slug) reasons.push("You said you would try this one first.");
    if (namedByYou) reasons.push("You named it as a career you dream about.");
    if (hits.length) reasons.push(`You could picture yourself doing this: “${hits[0].text}”.`);
    if (shared.length && !hits.length) reasons.push(`The work you picked points to ${shared.map((t) => TYPES[t].plain).join(", and ")}. This career has plenty of that.`);
    if (liked.length) reasons.push(`It uses ${liked.map((s) => SUBJECTS[s as SubjectKey] ?? s).join(" and ")}, which you chose as a favourite.`);
    if (strong.length) reasons.push(`It draws on what you say you are good at: ${strong.map((s) => STRENGTHS[s as Strength].toLowerCase()).join(", ")}.`);
    if ((parts.preferences ?? 0) >= 0.8) reasons.push("The working style is close to what you prefer.");
    if (!reasons.length) reasons.push("The overall pattern of your answers is closer to this than to most other careers here.");

    const cautions: string[] = [];
    if (long) cautions.push(`The shortest course that leads here takes ${c.minYears! % 1 ? c.minYears : Math.round(c.minYears!)} years, which is longer than you said you would like to study.`);
    if (parts.preferences !== undefined && parts.preferences < 0.5) cautions.push("The working day may differ from what you said you prefer.");
    for (const s of c.subjects) { const m = pct.get(s); if (m !== undefined && m < 50) cautions.push(`Your ${SUBJECTS[s as SubjectKey]} mark is ${Math.round(m)}%. This path uses the subject, so plan for extra support. It did not lower this match.`); }
    if (c.field === "Health" && !["psychologist"].includes(c.slug) && p.stream && ["pcmc", "commerce", "arts"].includes(p.stream)) cautions.push("Most routes ask for Biology in Class 12. Check the official body's rules.");
    if (c.field === "Engineering" && p.stream && ["pcb", "commerce", "arts"].includes(p.stream)) cautions.push("Engineering degrees normally ask for Mathematics, Physics and Chemistry in Class 12.");
    return { careerId: c.id, slug: c.slug, title: c.title, field: c.field, score, label: score >= 0.78 ? "Strong match" : score >= 0.64 ? "Good match" : "Worth exploring", parts, reasons, cautions, namedByYou };
  }).sort((x, y) => y.score - x.score || x.title.localeCompare(y.title));

  // Keep the list broad. Careers that do the work the student picked may fill five places in a field, others three.
  const seen: Record<string, number> = {};
  const list = matches.filter((m) => (seen[m.field] ?? 0) < (wanted.has(m.slug) ? 5 : 3) && (seen[m.field] = (seen[m.field] ?? 0) + 1)).slice(0, limit).filter((m, i) => i < 5 || m.score >= 0.5);
  return { version: 2, vector, top: top.slice(0, 3), flat: vector[top[0]] - vector[top[2]] < 0.8, matches: list, usedProfile: { subjects: p.favouriteSubjects.length > 0, marks: p.marks.length > 0 } };
}
