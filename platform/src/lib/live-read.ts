/** Reading dates from official pages. No AI is involved here: each reader copies what the page prints, or returns nothing. */
export type Window = { opensOn: string | null; closesOn: string | null };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return m >= 1 && m <= 12 && t.getUTCDate() === d && t.getUTCMonth() === m - 1 ? t.toISOString().slice(0, 10) : null; };
const DATE = /(\d{4})-(\d{2})-(\d{2})|(\d{1,2})[-./](\d{1,2})[-./](\d{4})|(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{4})|([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/;
/** Reads every date in a sentence, day first, as Indian notices write them. */
export function datesIn(s: string): string[] {
  const out: string[] = [];
  for (const m of s.matchAll(new RegExp(DATE, "g"))) {
    const mon = (x: string) => MONTHS.indexOf(x.slice(0, 3).toLowerCase()) + 1;
    const d = m[1] ? iso(+m[1], +m[2], +m[3]) : m[4] ? iso(+m[6], +m[5], +m[4]) : m[7] ? iso(+m[9], mon(m[8]), +m[7]) : iso(+m[12], mon(m[10]), +m[11]);
    if (d) out.push(d);
  }
  return out;
}
const entities = (s: string) => s.replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;|&rsquo;/g, "'").replace(/&ndash;|&#8211;/g, "–");
const NOISE = /visitors?\b|visited|last (page )?updat|updated on|page last|hits?\s*:|no\.? ?of user|copyright|©|^\d[\d,.:/ ]*$/i;
/** The lines a reader would see, without counters and "last updated" stamps that change on every visit. */
export function pageLines(html: string): string[] {
  const t = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|li|tr|h\d|section|article|ul|table|option|a)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  return entities(t).split("\n").map((l) => l.replace(/[\s\u200b]+/g, " ").trim()).filter((l) => l && !NOISE.test(l));
}
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff]+/g, " ").trim();
export const sameName = (a: string, b: string) => plain(a) === plain(b);
export const holds = (a: string, b: string) => plain(a).includes(plain(b));

export type NspScheme = Window & { name: string; guideline: string | null };
/** The public list on the National Scholarship Portal: one heading for each scheme, with its dates below. */
export function readNsp(html: string): NspScheme[] {
  const out: NspScheme[] = [];
  for (const part of html.replace(/<!--[\s\S]*?-->/g, "").split(/<h6\b/).slice(1)) {
    const name = entities(part.slice(part.indexOf(">") + 1).split(/<\/h6>/)[0].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!name || /^academic year/i.test(name)) continue;
    const text = entities(part.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "), get = (r: RegExp) => datesIn(r.exec(text)?.[1] ?? "")[0] ?? null;
    const link = /href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*Specifications/i.exec(part)?.[1];
    out.push({ name, opensOn: get(/Open from\s*:?\s*([\d-]{8,10})/i), closesOn: get(/Student Application\s+Open till\s*:?\s*([\d-]{8,10})/i), guideline: link ? new URL(entities(link), "https://scholarships.gov.in/").href : null });
  }
  return out;
}
/** Buddy4Study is where some companies take their applications. The page carries each round with its last date. */
const noYear = (s: string) => s.replace(/\b(FY\s*)?20\d\d(\s*[-–]\s*\d{2,4})?\b/gi, " ");
/** The same programme, whichever year is in its title. */
export const sameRound = (title: string, match: string) => holds(noYear(title), noYear(match));
export function readB4s(html: string, match: string): Window | null {
  const t = html.replace(/\\"/g, '"'), all = [...t.matchAll(/"deadline":"(\d{4}-\d{2}-\d{2})","title":"([^"]{3,200})"/g)].filter((m) => sameRound(m[2], match)).map((m) => m[1]).sort();
  return all.length ? { opensOn: null, closesOn: all.at(-1)! } : null;
}
export type Round = { title: string; opensOn: string | null; closesOn: string; eligibility: string[]; benefit: string; documents: string[] };
// Government awards (AICTE, UGC) are read from the national portal instead, so they are not listed twice.
const OTHERS = /\baicte\b|\bugc\b|\bministry\b|\bm\.?sc\b|\bm\.?pharm|admission|loan|\btest\b|coaching|course|coursera|fellowship|\bph\.?d|\bmba\b|postgraduate|\bm\.?tech|\bmds\b|\bpg\b|pre-matric|class(es)? (1|2|3|4|5|6|7|8|9|10|11)\b|10th|\bnsp\b|discount|abroad|interest form|funding program/i;
const STATES = /andhra|arunachal|assam|bihar|chhattisgarh|\bgoa\b|gujarat|haryana|himachal|jammu|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|punjab|rajasthan|sikkim|telangana|tripura|uttar|bengal|puducherry|\bdelhi\b|chandigarh|dadra|mathura/i;
/** Rounds on a Buddy4Study page that are open now and could suit a student from Tamil Nadu. A person still checks each one before it is shown. */
export function openRounds(html: string, today: string): Round[] {
  const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html), out = new Map<string, Round>(); if (!m) return [];
  let root: unknown; try { root = JSON.parse(m[1]); } catch { return []; }
  const lines = (v: unknown) => (typeof v === "string" ? pageLines(v) : []).filter((l) => l.length > 3 && !/^n\/?a$/i.test(l)).map((l) => l.slice(0, 300)), day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}/.exec(String(v ?? ""))?.[0] ?? null);
  const walk = (o: unknown) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk);
    const r = o as Record<string, unknown>, closesOn = day(r.deadline), title = typeof r.title === "string" ? entities(r.title).trim().slice(0, 180) : "";
    if (closesOn && title.length > 5 && "eligibility" in r) { const e = lines(r.eligibility), text = e.join(" "), w = { opensOn: day(r.applicationLaunchDate), closesOn };
      if (closesOn >= today && believable(w, today) && e.length && !OTHERS.test(title) && !STATES.test(title) && (!STATES.test(text) || /tamil|chennai|across india|pan[- ]india/i.test(text))) out.set(title, { title, ...w, eligibility: e.slice(0, 8), benefit: (lines(r.purposeAward)[0] ?? lines(r.benefits)[0] ?? "See the scholarship page."), documents: lines(r.requiredDocument).slice(0, 14) }); }
    Object.values(r).forEach(walk); };
  walk(root); return [...out.values()];
}
/** The first date printed after a fixed phrase, such as "Last date to apply is". */
export function readPhrase(html: string, phrase: string): (Window & { quote: string }) | null {
  const t = pageLines(html).join(" "), at = t.toLowerCase().indexOf(phrase.toLowerCase()); if (at < 0) return null;
  const quote = t.slice(at, at + phrase.length + 30), d = datesIn(quote)[0];
  return d ? { opensOn: null, closesOn: d, quote: quote.slice(0, quote.search(/\d{4}/) + 4) } : null;
}
/** A date far from today is more likely a misprint or a wrong reading than news. */
export const believable = (w: Window, today: string) => [w.opensOn, w.closesOn].every((d) => !d || Math.abs(Date.parse(d) - Date.parse(today)) < 420 * 86_400_000) && !(w.opensOn && w.closesOn && w.opensOn > w.closesOn);

const NEWS = /appl(y|ication)|last date|notif|extend|counsel|admission|result|schedule|registration|admit card|scholarship|exam|rank list|allot|விண்ணப்ப|கலந்தாய்வு|கடைசி/i;
/** What the page says now that it did not say before. Only lines with a current year and a word about applying are kept. */
export function newLines(before: string, now: string[], today: string): string[] {
  const old = new Set(before.split("\n").map(plain)), y = Number(today.slice(0, 4)), years = new RegExp(`\\b(${y}|${y + 1})\\b|\\b${y}[-–]${String(y + 1).slice(2)}\\b`);
  return [...new Set(now)].filter((l) => l.length >= 15 && !old.has(plain(l)) && NEWS.test(l) && years.test(l)).map((l) => (l.length > 260 ? l.slice(0, 257).trimEnd() + "…" : l)).slice(0, 4);
}
/** True only when the quote is really on the page and really prints the date. */
export const proven = (lines: string[], quote: string, dates: string[]) => quote.length > 8 && plain(lines.join(" ")).includes(plain(quote)) && dates.every((d) => datesIn(quote).includes(d));
