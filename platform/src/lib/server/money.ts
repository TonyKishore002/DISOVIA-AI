import type { Stream } from "@/db/schema";
import { scholarshipStatus } from "@/lib/dates";
import { matchScholarship, type Sensitive } from "@/lib/eligibility";
import { listScholarships } from "./queries";
const RANK = { likely: 0, check: 1, no: 2 } as const;
/** Scholarships a student of one stream can use now. Loans come last, and ones that cannot fit are left out. */
export async function moneyFor(stream: Stream | null, sens: Sensitive | null, today: string, max = 6) {
  return (await listScholarships()).map((s) => ({ s, w: scholarshipStatus(s, today), m: sens ? matchScholarship(s.rules, sens) : null }))
    .filter((x) => x.w.status !== "closed" && x.m?.verdict !== "no" && (!stream || !x.s.streams.length || x.s.streams.includes(stream)))
    .map((x) => ({ ...x, rank: (x.s.kind === "loan" ? 100 : 0) + (x.m ? RANK[x.m.verdict] * 10 : 0) + (stream && x.s.streams.length ? 0 : 1) + (x.s.rules.other?.length ? 3 : 0) }))
    .sort((a, b) => a.rank - b.rank).slice(0, max);
}
