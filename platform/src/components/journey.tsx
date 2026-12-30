"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { STAGES, type StageKey } from "@/lib/paths";
const under = (path: string, p: string) => path === p || path.startsWith(p + "/");
const stageOf = (path: string) => STAGES.findIndex((s) => s.match.some((m) => under(path, m)));
/** Shows the five steps on every guidance page, with the one this page belongs to. */
export function Journey({ done }: { done: StageKey[] }) {
  const path = usePathname(), at = stageOf(path);
  if (at < 0 && !under(path, "/dashboard") && !under(path, "/compare")) return null;
  return <nav aria-label="Your steps to a career"><ol className="journey">{STAGES.map((s, i) => { const d = done.includes(s.key); return <li key={s.key} className={d ? "done" : undefined}><Link href={s.href} aria-current={i === at ? "step" : undefined} title={s.name}><b aria-hidden="true">{d && i !== at ? <Check /> : i + 1}</b><span>{s.name}</span>{d && <span className="sr">, done</span>}</Link></li>; })}</ol></nav>;
}
/** One clear next step at the end of each page, so no page is a dead end. */
export function Onward({ done, latest }: { done: StageKey[]; latest: number | null }) {
  const path = usePathname(), at = stageOf(path);
  if (at < 0 || path === "/assessment") return null;
  const first = !done.includes("self"), next = STAGES[at + 1];
  const [title, text, href, cta] = first && at !== 0 ? ["Not sure if this is you?", "Take the career assessment first. It takes about three minutes, and everything else on Disovia then fits around you.", "/assessment", "Start my career assessment"]
    : at === 0 && under(path, "/profile") ? latest ? ["Next: careers that fit", "Your profile is part of every suggestion. See the careers that match you.", `/assessment/${latest}`, "See my careers"] : ["Next: know yourself", "Your profile is ready to use. Now tell us what you enjoy and how you like to work.", "/assessment", "Start my career assessment"]
    : next ? [`Next: ${next.name.toLowerCase()}`, next.next, next.href, next.name] : ["See everything together", "Your dashboard keeps your careers, courses, colleges and dates in one place.", "/dashboard", "Open my dashboard"];
  return <aside className="onward" aria-label="Next step"><div className="stack-sm"><h2>{title}</h2><p>{text}</p></div><Link className="btn" href={href}>{cta}</Link></aside>;
}
