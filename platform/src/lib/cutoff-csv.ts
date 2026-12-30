import { COMMUNITIES } from "./constants";
export type CutoffRow = { code: string; branch: string; community: string; year: number; mark: number };
const HEAD = ["tnea_code", "branch", "community", "year", "closing_mark"];
/** Splits one CSV line, with "quoted, values" supported. */
function cells(line: string) {
  const out: string[] = []; let v = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) { if (c === '"' && line[i + 1] === '"') { v += c; i++; } else if (c === '"') quoted = false; else v += c; }
    else if (c === '"') quoted = true; else if (c === ",") { out.push(v.trim()); v = ""; } else v += c;
  }
  return [...out, v.trim()];
}
/** The whole file is refused if any line is wrong, so a half-imported list can never appear. */
export function parseCutoffs(text: string): { rows: CutoffRow[]; errors: string[] } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()), errors: string[] = [], rows = new Map<string, CutoffRow>(), now = new Date().getFullYear();
  if (cells(lines[0] ?? "").map((c) => c.toLowerCase()).join() !== HEAD.join()) return { rows: [], errors: [`The first line must be: ${HEAD.join(",")}`] };
  lines.slice(1).forEach((l, i) => {
    const c = cells(l), n = i + 2, [code, branch, com, y, m] = c, year = Number(y), mark = Number(m), community = com?.toUpperCase();
    if (c.length !== 5) errors.push(`Line ${n}: expected 5 values, found ${c.length}`); else if (!/^\d{1,5}$/.test(code)) errors.push(`Line ${n}: “${code}” is not a TNEA code`); else if (!branch) errors.push(`Line ${n}: the branch is empty`); else if (!(community in COMMUNITIES)) errors.push(`Line ${n}: “${com}” is not a community code`); else if (!Number.isInteger(year) || year < 2015 || year > now) errors.push(`Line ${n}: check the year`); else if (!m || !(mark >= 0 && mark <= 200)) errors.push(`Line ${n}: the mark must be from 0 to 200`);
    else { const k = `${code}|${branch}|${community}|${year}`; if (rows.has(k)) errors.push(`Line ${n}: repeats an earlier line`); rows.set(k, { code: String(Number(code)), branch, community, year, mark }); }
  });
  if (lines.length < 2) errors.push("The file has no rows"); return { rows: errors.length ? [] : [...rows.values()], errors };
}
