import type { FactRow } from "@/lib/server/queries";
import type { FactStatus } from "@/db/schema";
import { fmtDate } from "@/lib/constants";
import { Ext } from "./ui";

export const STATUS: Record<FactStatus, [string, string]> = {
  admin_verified: ["good", "Checked by an administrator"], official_source: ["blue", "From an official source, awaiting our second check"],
  editorial: ["iris", "Written by Disovia to explain"], unverified: ["warn", "Not confirmed"], outdated: ["bad", "May be out of date"],
};
const NAMES: Record<string, string> = { name: "name", address: "address", district: "district", intake: "approved places", website: "website", affiliation: "affiliation", ranking: "ranking", programmes: "programmes", fees: "fees", description: "description", duration: "duration", eligibility: "eligibility", curriculum: "subjects by semester", summary: "summary", day_to_day: "working day", entry_routes: "how to get in", progression: "progression", skills: "skills", tasks: "tasks", interests: "interest pattern", benefit: "benefit", dates: "dates", pattern: "exam pattern", fee: "fee", steps: "how to apply", purpose: "what it is for", workplaces: "where people work", further: "what to study next", documents: "papers to keep ready", lastCycle: "last year’s dates", syllabus: "syllabus", accreditation: "accreditation", facilities: "facilities", admissionNotes: "admission notes" };
export const factName = (f: string) => NAMES[f] ?? f.replace(/([A-Z_])/g, " $1").toLowerCase();

/** Lists each source once, with the facts it supports and how far they have been checked. */
export function Sources({ facts }: { facts: FactRow[] }) {
  const groups = new Map<string, FactRow[]>();
  for (const f of facts) { const k = `${f.url ?? ""}|${f.status}`; groups.set(k, [...(groups.get(k) ?? []), f]); }
  return <section className="stack" aria-labelledby="sources-h"><h2 className="h3" id="sources-h">Where this comes from</h2>
    {groups.size ? <ul className="src-list">{[...groups.values()].map((g) => <li key={g[0].url + g[0].status + g[0].field} className="src stack-sm">
      <span>{g[0].url ? <Ext href={g[0].url} className="">{g[0].title}</Ext> : <b style={{ color: "#000" }}>Disovia</b>}{g[0].publisher && <>, {g[0].publisher}</>}</span>
      <span>Used for: {[...new Set(g.map((x) => factName(x.field)))].join(", ")}.{g[0].url && g[0].retrievedAt && ` Read on ${fmtDate(g[0].retrievedAt)}.`}{g[0].verifiedAt && ` Checked on ${fmtDate(g[0].verifiedAt)}.`}{[...new Set(g.map((x) => x.note).filter(Boolean))].map((n) => ` ${n}.`)}</span>
      <span><span className={`tag ${STATUS[g[0].status][0]}`}>{STATUS[g[0].status][1]}</span></span></li>)}</ul> : <p className="muted">No sources recorded.</p>}
  </section>;
}
