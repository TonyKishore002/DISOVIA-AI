"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { fmtDate } from "@/lib/constants";
import { PATHS } from "@/lib/paths";
import type { Compare, Fit, GuideResult, Plan, Report } from "@/lib/guide-types";
import { SaveButton, Status, post, send, useSubmit } from "./client";
import { AddTask } from "./tasks";

export type AiState = { ready: boolean; consent: boolean; admin: boolean };
type Ask = { task: "report"; assessmentId: number; language?: "en" | "ta" } | { task: "fit"; type: "career" | "course" | "college"; slug: string } | { task: "compare"; type: "career" | "course" | "college"; slugs: string[] } | { task: "plan" };
const TEXT = {
  report: { title: "Your career report", busy: "Reading your answers and writing your report. This usually takes under a minute.", ask: "Write my report", none: "Your answers are matched to careers below. When AI guidance is on, you also get a written report here: what your answers say together, five careers explained for you, and which stream fits." },
  fit: { title: "Is this right for you?", busy: "Comparing this with what you have told us.", ask: "Check how it fits me", none: "When AI guidance is on, this box explains how this fits your interests, strengths and subjects." },
  compare: { title: "Which one suits you more?", busy: "Weighing these up against your answers.", ask: "Help me choose", none: "When AI guidance is on, it can weigh these choices against what you have told us." },
  plan: { title: "Your personal plan", busy: "Working out your next steps.", ask: "Write my plan", none: "When AI guidance is on, you get a personal plan here, based on your profile, your assessment and what you have saved." },
};
export function Consent({ compact = false }: { compact?: boolean }) {
  const s = useSubmit(), router = useRouter();
  return <div className={compact ? "stack" : "box tint"}>{!compact && <h2 className="h3">Turn on AI guidance</h2>}<p>Disovia uses Claude, an AI made by Anthropic, to write your report and guidance. We send it your answers, your profile and what you have saved, but not your name or email. Optional eligibility details are sent only if you switched that on in your profile. AI can make mistakes, so check important facts on the official website.</p><div className="row"><button className="btn" disabled={s.busy} onClick={() => s.run(async () => { await send("PUT", "/api/counsellor/consent", { consent: true }); router.refresh(); })}>I agree, turn it on</button><Link className="link small" href="/privacy">Read more about privacy</Link></div><p className="small">You can say no and still use everything else. If you are under 18, please ask a parent or guardian first.</p><Status error={s.error} /></div>;
}
const list = (a: string[]) => <ul className="bullets">{a.map((x) => <li key={x}>{x}</li>)}</ul>;
const FIT = { strong: ["good", "Fits you well"], partly: ["blue", "Fits in part"], stretch: ["warn", "Would be a stretch"] } as const, PATH_FIT = { strong: ["good", "Strong fit"], possible: ["blue", "Possible"], less_likely: ["", "Less likely"] } as const, WHEN = { this_week: "This week", this_month: "This month", later: "Later" };

function ReportView({ r, saved }: { r: Report; saved: number[] }) {
  return <><div className="stack"><h3 className="h2">{r.headline}</h3><p className="lead">{r.summary}</p></div>
    <section><h3>What stands out about you</h3><dl className="facts" style={{ marginTop: 14 }}>{r.strengths.map((s) => <div key={s.name}><dt style={{ color: "#000", fontSize: "1rem" }}>{s.name}</dt><dd style={{ fontWeight: 400 }}>{s.evidence}</dd></div>)}</dl></section>
    <section><h3>Careers to explore first</h3><ol className="ai-picks" style={{ marginTop: 14 }}>{r.careers.map((c, i) => <li key={c.slug}><b aria-hidden="true">{i + 1}</b><div><p className="row between"><Link className="h3" href={`/careers/${c.slug}`}>{c.title}</Link><SaveButton key={`${c.id}${saved.includes(c.id)}`} type="career" id={c.id} saved={saved.includes(c.id)} signedIn /></p><p>{c.why}</p><dl><dt>What may be hard</dt><dd>{c.challenge}</dd><dt>Try this month</dt><dd>{c.try_this}</dd></dl></div></li>)}</ol></section>
    <section><h3>Engineering, medical, or arts and science?</h3><ul className="list" style={{ marginTop: 14 }}>{r.streams.map((s) => <li key={s.stream} className="stack-sm"><p className="row"><Link className="strong" href={`/streams/${s.stream}`}>{PATHS[s.stream].title}</Link><span className={`tag ${PATH_FIT[s.fit][0]}`}>{PATH_FIT[s.fit][1]}</span></p><p>{s.why}</p></li>)}</ul></section>
    <section><h3>Talk about these at home</h3>{list(r.questions)}</section></>;
}
const FitView = ({ r }: { r: Fit }) => <><p className="row"><span className={`tag ${FIT[r.verdict][0]}`}>{FIT[r.verdict][1]}</span></p><p className="lead">{r.summary}</p><div className="grid cols-2"><div><h4>Why it could suit you</h4>{list(r.for_you)}</div><div><h4>Think about this</h4>{list(r.watch_out)}</div></div><p><strong>Next: </strong>{r.next_step}</p></>;
const CompareView = ({ r, names }: { r: Compare; names: Record<string, string> }) => <><p className="lead">{r.summary}</p><dl className="facts">{r.options.map((o) => <div key={o.slug}><dt style={{ color: "#000", fontSize: "1rem" }}>{names[o.slug] ?? o.slug}</dt><dd style={{ fontWeight: 400 }}>Choose this if {o.choose_if}<br /><span className="muted">{o.think_about}</span></dd></div>)}</dl><p><strong>Ask yourself: </strong>{r.question}</p></>;
const PlanView = ({ r }: { r: Plan }) => <><p className="lead">{r.message}</p><ol className="ai-picks">{r.steps.map((s, i) => <li key={s.title + i}><b aria-hidden="true">{i + 1}</b><div className="stack-sm"><p className="row"><Link className="strong" href={s.page}>{s.title}</Link><span className="tag">{WHEN[s.when]}</span></p><p>{s.why}</p><div className="row"><AddTask title={s.title} href={s.page} /></div></div></li>)}</ol></>;

/** Guidance written by the AI for this student. It always says who wrote it, when, and what happens when it is not available. */
export function Guide({ ask, initial, ai, auto = false, saved = [], names = {}, children }: { ask: Ask; initial: GuideResult | null; ai: AiState; auto?: boolean; saved?: number[]; names?: Record<string, string>; children?: ReactNode }) {
  const [r, setR] = useState(initial), [busy, setBusy] = useState(false), [error, setError] = useState(""), [lang, setLang] = useState<"en" | "ta">("en"), started = useRef(false), T = TEXT[ask.task], on = ai.ready && ai.consent;
  async function go(fresh = false, language = lang) {
    setBusy(true); setError("");
    try { setR(await post<GuideResult>("/api/guide", { ...ask, ...(ask.task === "report" ? { language } : {}), fresh })); setLang(language); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  useEffect(() => { if (auto && on && !initial && !started.current) { started.current = true; go(); } });
  const c = r?.content;
  return <section className={`ai ${on || r ? "" : "quiet"}`} aria-labelledby={"ai-" + ask.task} aria-busy={busy}>
    <div className="row between"><h2 id={"ai-" + ask.task}>{T.title}</h2>{ask.task === "report" && r && on && <div className="seg" role="group" aria-label="Report language">{([["en", "English"], ["ta", "தமிழ்"]] as const).map(([l, n]) => <button key={l} type="button" lang={l} aria-pressed={lang === l} disabled={busy} onClick={() => lang !== l && go(false, l)}>{n}</button>)}</div>}</div>
    {busy ? <div className="work" role="status"><p>{T.busy}</p><i aria-hidden="true" /></div> : c ? <div className="stack-lg" lang={lang} style={{ gap: 32 }}>{ask.task === "report" ? <ReportView r={c as Report} saved={saved} /> : ask.task === "fit" ? <FitView r={c as Fit} /> : ask.task === "compare" ? <CompareView r={c as Compare} names={names} /> : <PlanView r={c as Plan} />}</div>
      : !ai.ready ? <><p>{T.none}</p>{ai.admin ? <p><Link className="btn" href="/admin/ai">Connect AI</Link></p> : <p className="muted small">AI guidance is not connected on this website yet.</p>}</> : !ai.consent ? <Consent compact /> : <div className="stack">{children ?? <p>{ask.task === "fit" ? "Get a short, honest view based on your assessment and profile." : ask.task === "compare" ? "Get a view on the difference that matters most for you." : "Based on your profile, your assessment and what you have saved."}</p>}{!error && <div><button className="btn" onClick={() => go()}><Sparkles />{T.ask}</button></div>}</div>}
    {error && !busy && <><Status error={error} /><div><button className="btn ghost sm" onClick={() => go()}>Try again</button></div></>}
    {r && !busy && <div className="ai-by"><Sparkles aria-hidden="true" /><span>Written by AI for you on {fmtDate(r.at)}. It can make mistakes. Facts on Disovia pages come from official records.</span>{on && <button className="link" onClick={() => go(true)}>{r.stale ? "Your details have changed. Update it" : "Write it again"}</button>}</div>}
  </section>;
}
