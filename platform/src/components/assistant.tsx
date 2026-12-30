"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MessageCircleQuestion, Sparkles, X } from "lucide-react";
import { Chat } from "./chat";
import { Consent } from "./guide";
import type { About } from "@/lib/server/about";

const EVENT = "disovia:ask";
/** Opens the assistant with a question already asked. */
export function AskButton({ text, children }: { text: string; children: string }) {
  return <button type="button" className="btn ghost sm" onClick={() => dispatchEvent(new CustomEvent(EVENT, { detail: text }))}><Sparkles aria-hidden="true" />{children}</button>;
}
const ideas = (path: string) =>
  /^\/exams\/./.test(path) ? ["Are the new dates announced?", "What is this exam for?", "How do I apply for this?", "What should I prepare this month?"]
  : /^\/scholarships\/./.test(path) ? ["How do I apply for this?", "Can I get this?", "What is this for?", "Which papers do I need?"]
  : /^\/courses\/./.test(path) ? ["How do I apply for this course?", "What is this course for?", "Is this course right for me?", "What jobs can I get after this?"]
  : /^\/careers\/./.test(path) ? ["Which course should I choose for this?", "What is hard about this job?", "Does this career fit me?"]
  : /^\/colleges\/./.test(path) ? ["How do I get admission here?", "What should I check before I choose this college?"]
  : /^\/(scholarships|apply)/.test(path) ? ["Which scholarships are open now?", "Which papers should I get ready first?", "What are the latest admission dates?"]
  : null;
const GENERAL = ["What careers could suit me?", "Which medical courses do not need NEET?", "What are the latest TNEA and NEET dates?", "Engineering or arts: how do I decide?"];
/** What the assistant knows about the student. It follows every change to the profile, the assessment and saved items. */
function Knows({ about, ai }: { about: About; ai: boolean }) {
  const key = about.knows.join("|");
  return <details className="knows"><summary><span key={key} className="knows-line"><Sparkles aria-hidden="true" />{about.knows.length ? `I know: ${about.knows.slice(0, 2).join(", ")}${about.knows.length > 2 ? ` and ${about.knows.length - 2} more` : ""}` : "I do not know you yet"}</span></summary>
    <div className="stack-sm">{about.knows.length > 0 && <ul className="chips">{about.knows.map((k) => <li className="tag" key={k}>{k}</li>)}</ul>}{about.updated && <p className="small muted">Updated {about.updated}. Change your profile and my next answer uses it.</p>}{about.shares === false && ai && <p className="small muted">Your optional details, such as family income, are not shared with the AI.</p>}
      <p className="row small"><Link href="/profile">{about.knows.length ? "Change my details" : "Tell me about yourself"}</Link>{about.missing === "assessment" && <Link href="/assessment">Take the assessment</Link>}</p></div></details>;
}

/** The helper that is available on every page. It stays open while the student moves between pages. */
export function Assistant({ signedIn, ai, consent, admin, about }: { signedIn: boolean; ai: boolean; consent: boolean; admin: boolean; about: About | null }) {
  const path = usePathname(), [open, setOpen] = useState(false), [seen, setSeen] = useState(false), [round, setRound] = useState(0), [ask, setAsk] = useState<{ text: string; n: number } | null>(null), [plain, setPlain] = useState(false), [lift, setLift] = useState(true);
  const box = useRef<HTMLDivElement>(null), opener = useRef<HTMLElement | null>(null);
  const show = () => { opener.current = document.activeElement as HTMLElement; setSeen(true); setOpen(true); setTimeout(() => box.current?.querySelector<HTMLElement>("textarea, .assist-body a, .assist-body button")?.focus(), 30); };
  // The round button is drawn again only after closing, so focus waits for it.
  const hide = () => { setOpen(false); setTimeout(() => (opener.current?.isConnected && opener.current !== document.body ? opener.current : document.getElementById("assist-open"))?.focus(), 30); };
  useEffect(() => { const on = (e: Event) => { setAsk((x) => ({ text: (e as CustomEvent<string>).detail, n: (x?.n ?? 0) + 1 })); show(); }; addEventListener(EVENT, on); return () => removeEventListener(EVENT, on); }, []);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open]);
  // At the top of the landing page the button sits above the stream cards, so it covers none of them.
  useEffect(() => { const on = () => setLift(scrollY < 80); on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on); }, [path]);
  if (path.startsWith("/admin") || path.startsWith("/counsellor")) return null;
  const name = ai ? "Ask Disovia AI" : "Ask a question", waiting = signedIn && ai && !consent && !plain;
  return <>{!open && <button id="assist-open" className={`assist-open${path === "/" && lift ? " lift" : ""}`} aria-label={name} onClick={show}><MessageCircleQuestion aria-hidden="true" /><span>{name}</span></button>}
    {seen && <div ref={box} className="assist" role="dialog" aria-label={name} hidden={!open}>
      <div className="assist-head on-dark"><div><b>{name}</b><span>{ai ? "Careers, courses, colleges and the latest official dates" : "Search our records"}</span></div><span className="row" style={{ flexWrap: "nowrap" }}>{signedIn && !waiting && <button className="assist-new" onClick={() => { setAsk(null); setRound(round + 1); }}>New</button>}<button className="assist-x" aria-label="Close" onClick={hide}><X /></button></span></div>
      <div className="assist-body">{!signedIn ? <div className="assist-pad stack"><h2 className="h3">Ask anything about your career</h2><p>Which course suits you, how to apply, which exams you need. Create a free account so answers can fit your marks, subjects and interests.</p>{ask && <p className="notice">Your question: {ask.text}</p>}<div className="row"><Link className="btn" href={`/register?next=${encodeURIComponent(path)}`} onClick={() => setOpen(false)}>Create an account</Link><Link className="btn ghost" href={`/login?next=${encodeURIComponent(path)}`} onClick={() => setOpen(false)}>Sign in</Link></div></div>
        : waiting ? <div className="assist-pad stack"><Consent compact /><div><button className="btn ghost sm" onClick={() => setPlain(true)}>No, just search the records</button></div></div>
        : <>{!ai && <p className="assist-off">{admin ? <>AI is not connected yet, so I answer from our records. <Link href="/admin/ai">Connect AI</Link></> : "AI is not connected on this website yet, so I answer from our records and your profile."}</p>}{about && <Knows about={about} ai={ai && consent} />}<Chat key={round} id={null} initial={[]} ai={ai} consent={consent} fromAssessment={false} embedded page={path} ideas={ideas(path) ?? about?.ideas ?? GENERAL} ask={ask} /></>}</div></div>}</>;
}
