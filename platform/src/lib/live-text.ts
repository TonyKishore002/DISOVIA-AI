import type { ExamEvent, ScholarshipKind } from "@/db/schema";
import { fmtDate } from "./constants";
export const KIND: Record<ScholarshipKind, string> = { central: "Central government", state: "Tamil Nadu government", trust: "Trust or company", loan: "Education loan" };
export const KIND_TAB: Record<ScholarshipKind, string> = { central: "Central government", state: "Tamil Nadu government", trust: "Trusts and companies", loan: "Education loans" };
const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
/** "today at 7:40 pm", "yesterday at 9:05 am" or a plain date. */
export function when(d: Date | string, now = new Date()) {
  const x = new Date(d), at = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(x);
  return day(x) === day(now) ? `today at ${at}` : day(x) === day(new Date(now.getTime() - 86_400_000)) ? `yesterday at ${at}` : `on ${fmtDate(x)}`;
}
type U = { kind: "dates" | "scheme" | "page"; status: string; url?: string | null; entityType: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null };
export const span = (e: { start: string; end: string }) => `${fmtDate(e.start)}${e.end !== e.start ? ` to ${fmtDate(e.end)}` : ""}`;
/** One plain sentence about what changed. Nothing here is written by AI. */
export function updateLine(u: U): string {
  if (u.kind === "scheme" && u.url?.includes("buddy4study")) return u.status === "review" ? "A scholarship we do not have yet. Read who can apply, correct the text if needed, then show it on the website." : "A new scholarship from a company or trust. A person read it before we added it.";
  if (u.kind === "scheme") return "New on the National Scholarship Portal. We added it with a link to the official guideline.";
  if (u.kind === "page") return "The official page has new lines. We have not checked what they mean yet.";
  if (u.entityType === "exam") { const e = ((u.after?.events ?? []) as ExamEvent[]).map((x) => `${x.label}: ${span(x)}`).join("; "); return u.status === "applied" ? `New dates: ${e}.` : `The official page seems to show new dates: ${e}. We are checking them.`; }
  const a = u.after as { closesOn?: string | null } | null, b = u.before as { closesOn?: string | null } | null;
  if (u.status !== "applied") return `The official page now shows ${a?.closesOn ? `${fmtDate(a.closesOn)} as the last date` : "different dates"}. We are checking it.`;
  return a?.closesOn && a.closesOn !== b?.closesOn ? `The last date is now ${fmtDate(a.closesOn)}.${b?.closesOn ? ` It was ${fmtDate(b.closesOn)}.` : ""}` : "The opening date changed.";
}
