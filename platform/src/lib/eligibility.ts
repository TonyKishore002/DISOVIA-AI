import type { ScholarshipRules, SubjectMark } from "@/db/schema";
import type { Community } from "./constants";

/** Optional details a student may choose to store (encrypted). Every field can be absent. */
export type Sensitive = { community?: Community; familyIncome?: number; gender?: "female" | "male" | "other"; firstGraduate?: boolean; govtSchool?: boolean; disability?: boolean; hardship?: boolean };

export type TneaCheck = { status: "meets" | "below" | "unknown"; average: number | null; rankMark: number | null; required: number; assumedGeneral: boolean; missing: string[] };

/** Minimum marks from the TNEA 2026 brochure. This is eligibility to apply, never a chance of admission. */
export function tneaEligibility(marks: SubjectMark[], community?: Community): TneaCheck {
  const required = !community || community === "OC" ? 45 : 40;
  const pct = (s: string) => { const m = marks.find((x) => x.subject === s); return m && m.outOf > 0 ? (m.mark / m.outOf) * 100 : null; };
  const [m, p, c] = [pct("maths"), pct("physics"), pct("chemistry")];
  const missing = [m === null && "Mathematics", p === null && "Physics", c === null && "Chemistry"].filter(Boolean) as string[];
  if (missing.length) return { status: "unknown", average: null, rankMark: null, required, assumedGeneral: !community, missing };
  const average = (m! + p! + c!) / 3;
  return { status: average >= required ? "meets" : "below", average, rankMark: m! + p! / 2 + c! / 2, required, assumedGeneral: !community, missing: [] };
}

export type RuleCheck = { label: string; result: "met" | "not_met" | "unknown" };
export type ScholarshipMatch = { verdict: "likely" | "check" | "no"; checks: RuleCheck[] };

export function matchScholarship(rules: ScholarshipRules, s: Sensitive): ScholarshipMatch {
  const checks: RuleCheck[] = [];
  const add = (label: string, known: boolean, ok: boolean) => checks.push({ label, result: !known ? "unknown" : ok ? "met" : "not_met" });
  if (rules.gender) add(rules.gender === "female" ? "For girls" : "For boys", s.gender !== undefined, s.gender === rules.gender);
  if (rules.communities) add(`For ${rules.communities.join(", ")} students`, s.community !== undefined, !!s.community && rules.communities.includes(s.community));
  if (rules.incomeMax) add(`Family income up to ₹${(rules.incomeMax / 100000).toLocaleString("en-IN")} lakh a year`, s.familyIncome !== undefined, (s.familyIncome ?? 0) <= rules.incomeMax);
  if (rules.disability) add("Disability of 40% or more", s.disability !== undefined, !!s.disability);
  if (rules.firstGraduate) add("First graduate in the family", s.firstGraduate !== undefined, !!s.firstGraduate);
  if (rules.govtSchool) add("Studied Classes 6 to 12 in a government school", s.govtSchool !== undefined, !!s.govtSchool);
  if (rules.hardship) add("One of the hardship conditions in the guidelines", s.hardship !== undefined, !!s.hardship);
  // These depend on something the platform cannot know, so they always stay "to check".
  if (rules.percentile80) checks.push({ label: "Above the 80th percentile in your board and stream", result: "unknown" });
  if (rules.notifiedInstitution) checks.push({ label: "Admitted to an institution on the scheme's list", result: "unknown" });
  if (rules.aicte) checks.push({ label: "Admitted to an AICTE-approved institution", result: "unknown" });
  if (rules.tnea) checks.push({ label: "Admitted through TNEA counselling", result: "unknown" });
  if (rules.minPercent) checks.push({ label: `At least ${rules.minPercent}% in Class 12`, result: "unknown" });
  for (const x of rules.other ?? []) checks.push({ label: x, result: "unknown" });
  // A place on a list or a rank is settled later. Every other open question has to be answered before we say it fits.
  const later = (l: string) => /^(Admitted (to|through) |Above the 80th percentile)/.test(l);
  return { checks, verdict: checks.some((c) => c.result === "not_met") ? "no" : checks.some((c) => c.result === "met") && !checks.some((c) => c.result === "unknown" && !later(c.label)) ? "likely" : "check" };
}
