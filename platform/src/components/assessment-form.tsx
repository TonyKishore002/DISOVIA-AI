"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DAYS, FIXED_QUESTIONS, PICK, STRENGTHS, WORK, WORK_GROUPS, YEARS, type Answers, type Question, type Strength } from "@/lib/assessment";
import { STREAMS, SUBJECTS, SUBJECT_KEYS } from "@/lib/constants";
import { CatchUp, Chips, Field, Status, post, send, useSubmit } from "./client";

const KEY = "disovia-assessment-2", STEPS = ["Which work can you picture yourself doing?", "What suits you?", "Your shortlist"];
type Ask = { careers: { slug: string; title: string }[]; questions: Question[]; by: "ai" | "fixed" };
const Pick = ({ legend, hint, name, options, value, onPick, stacked }: { legend: string; hint?: ReactNode; name: string; options: [string, string][]; value?: string; onPick: (v: string) => void; stacked?: boolean }) => <fieldset className="field"><legend className="q-title">{legend}</legend>{hint && <p className="hint">{hint}</p>}<div className={stacked ? "stack-sm" : "chips"}>{options.map(([v, t]) => <label className={`chip ${stacked ? "choice" : ""}`} key={v}><input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} /><span>{t}</span></label>)}</div></fieldset>;
/** Three short screens. Every question is about work, and the last screen is built from the careers that came up. */
export function AssessmentForm({ profile, needSubjects, needGroup, aiOn }: { profile: Record<string, unknown> & { ambition: string | null }; needSubjects: boolean; needGroup: boolean; aiOn: boolean }) {
  const [a, set] = useState<Answers>({ work: [], strengths: [], ambition: profile.ambition?.slice(0, 200) ?? "" }), [step, setStep] = useState(0), [fav, setFav] = useState<string[]>([]), [group, setGroup] = useState(""), [warn, setWarn] = useState(""), [ask, setAsk] = useState<(Ask & { for: string }) | null>(null), [thinking, setThinking] = useState(false);
  const s = useSubmit(), router = useRouter(), head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { try { const d = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); if (Array.isArray(d?.a?.work)) { set(d.a); setStep(Math.min(d.step ?? 0, 1)); setFav(d.fav ?? []); setGroup(d.group ?? ""); } } catch {} }, []);
  useEffect(() => { if (a.work.length) try { sessionStorage.setItem(KEY, JSON.stringify({ a, step, fav, group })); } catch {} }, [a, step, fav, group]);
  const patch = (p: Partial<Answers>) => { setWarn(""); set((x) => ({ ...x, ...p })); };
  const toggle = (id: string, on: boolean) => { setWarn(""); set((x) => { const rest = x.work.filter((w) => w !== id); return { ...x, work: on && rest.length < PICK.workMax ? [...rest, id] : rest }; }); };
  const go = (n: number) => { setWarn(""); setStep(n); scrollTo({ top: 0 }); setTimeout(() => head.current?.focus({ preventScroll: true }), 0); };
  const missing = step === 0 ? a.work.length < PICK.workMin && "Choose at least two." : step === 1 ? (!a.strengths.length ? "Choose at least one thing you do well." : !a.day ? "Choose the kind of working day you would like." : !a.years ? "Choose how long you are happy to study." : needGroup && !group ? "Choose your Class 12 group." : false) : false;
  const body = (withLast: boolean) => ({ work: a.work, strengths: a.strengths, day: a.day, years: a.years, ambition: a.ambition?.trim() || undefined, ...(withLast ? { first: a.first, reflections: ask?.questions.map((q) => ({ q: q.q, a: a.reflections?.find((r) => r.q === q.q)?.a ?? "" })).filter((r) => r.a) } : {}) });
  // The last screen is written from the answers so far, and only again if they change.
  async function shortlist() {
    if ((needSubjects && fav.length) || group) await send("PUT", "/api/profile", { ...profile, ...(needSubjects && fav.length ? { favouriteSubjects: fav } : {}), ...(group ? { stream: group } : {}) }).catch(() => {});
    const rest = body(false), key = JSON.stringify([rest, fav, group]);
    if (ask?.for !== key) {
      setThinking(true); let q: Ask = { careers: [], questions: FIXED_QUESTIONS, by: "fixed" };
      try { q = await post<Ask>("/api/guide/questions", rest); } catch {}
      setAsk({ ...q, for: key }); set((x) => ({ ...x, first: q.careers.some((c) => c.slug === x.first) ? x.first : undefined, reflections: [] })); setThinking(false);
    }
    go(2);
  }
  const finish = () => s.run(async () => { const r = await post<{ id: number }>("/api/assessment", body(true)); try { sessionStorage.removeItem(KEY); } catch {} router.push(`/assessment/${r.id}`); router.refresh(); });
  const answer = (q: string, v: string) => patch({ reflections: [...(a.reflections ?? []).filter((r) => r.q !== q), { q, a: v }] });
  return <form className="stack-lg" method="post" style={{ maxWidth: 1080 }} onSubmit={(e) => { e.preventDefault(); if (missing) return setWarn(missing); if (thinking) return; if (step === 0) go(1); else if (step === 1) void shortlist(); else finish(); }}>
    <CatchUp /><div className="stack"><div className="bar-steps" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div><p className="small muted">Step {step + 1} of 3</p><h2 ref={head} tabIndex={-1} style={{ outline: "none" }}>{STEPS[step]}</h2>
      {step === 0 && <p className="muted">Choose two to four. These are things people really do at work, in every stream. Do not worry about marks yet.</p>}{step === 2 && <p className="muted">{ask?.by === "ai" ? "These careers came up from your answers, and AI wrote the questions about them." : "These careers came up from your answers."} You can skip any question here.</p>}</div>
    {step === 0 && <div className="stack-lg">{(Object.keys(WORK_GROUPS) as (keyof typeof WORK_GROUPS)[]).map((g) => <fieldset className="stack" key={g}><legend className="q-title" style={{ marginBottom: 14 }}>{WORK_GROUPS[g]}</legend><div className="work-grid">{WORK.filter((w) => w.group === g).map((w) => { const on = a.work.includes(w.id); return <label className="work-card" key={w.id}><input type="checkbox" checked={on} disabled={!on && a.work.length >= PICK.workMax} onChange={(e) => toggle(w.id, e.target.checked)} /><span>{w.text}</span></label>; })}</div></fieldset>)}<p className="small strong" role="status">{a.work.length} of {PICK.workMax} chosen{a.work.length >= PICK.workMax ? ". Untick one to change your mind." : ""}</p></div>}
    {step === 1 && <div className="form">
      <Chips legend="What do you do well?" hint="Choose up to three. Think about what teachers and friends say." max={PICK.strengths} options={Object.entries(STRENGTHS)} value={a.strengths} onChange={(v) => patch({ strengths: v as Strength[] })} />
      <Pick legend="Which working day would you like most?" name="day" options={Object.entries(DAYS).map(([k, d]) => [k, d.text])} value={a.day} onPick={(day) => patch({ day })} />
      <Pick legend="How long are you happy to study after Class 12?" hint="Some careers need three years, and others need five or more." name="years" options={Object.entries(YEARS).map(([k, y]) => [k, y.text])} value={a.years} onPick={(years) => patch({ years })} />
      {needGroup && <Pick legend="What is your Class 12 group?" hint="It decides which courses you can apply for. We save it to your profile." name="group" options={Object.entries(STREAMS)} value={group} onPick={(v) => { setWarn(""); setGroup(v); }} />}
      {needSubjects && <Chips legend="Which subjects do you enjoy most?" hint="Choose up to six. We save them to your profile." max={6} options={SUBJECT_KEYS.map((k) => [k, SUBJECTS[k]])} value={fav} onChange={setFav} />}
      <Field label="Is there a career you already dream about?" hint="Optional">{(p) => <input {...p} className="input" maxLength={200} value={a.ambition ?? ""} onChange={(e) => patch({ ambition: e.target.value })} />}</Field></div>}
    {step === 2 && ask && <div className="form">{ask.careers.length > 1 && <Pick stacked legend="If you could spend one week trying one of these, which would you choose first?" name="first" options={ask.careers.map((c) => [c.slug, c.title])} value={a.first} onPick={(first) => patch({ first })} />}
      {ask.questions.map((q, i) => <Pick stacked key={q.q} legend={q.q} name={`q${i}`} options={q.options.map((o) => [o, o])} value={a.reflections?.find((r) => r.q === q.q)?.a} onPick={(v) => answer(q.q, v)} />)}</div>}
    {thinking && <div className="work" role="status"><p>{aiOn ? "Finding careers that match, and writing two questions about them." : "Finding careers that match."}</p><i aria-hidden="true" /></div>}
    <div className="stack"><Status error={warn || s.error} /><div className="row">{step > 0 && <button type="button" className="btn ghost" onClick={() => go(step - 1)}>Back</button>}<button className="btn" disabled={s.busy || thinking}>{step < 2 ? "Continue" : s.busy ? "Working it out" : "See my result"}</button></div></div></form>;
}
